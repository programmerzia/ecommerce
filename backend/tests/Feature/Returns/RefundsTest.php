<?php

require_once __DIR__.'/ReturnHelpers.php';

use App\Modules\Payments\Contracts\GatewayRefundResult;
use App\Modules\Payments\Contracts\PaymentGateway;
use App\Modules\Payments\Events\RefundCompleted;
use App\Modules\Payments\Support\GatewayRegistry;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Str;

function refundPayment(string $paymentId, array $body, ?string $key = null, ?string $role = 'accounts-manager')
{
    return adminJson('POST', "/payments/{$paymentId}/refunds", $body, ['Idempotency-Key' => $key ?? (string) Str::uuid()], $role);
}

it('refunds a received return manually, completing the refund, the payment and the return', function () {
    [$v] = stockedVariants([5]);
    [$order, $headers] = deliveredOrder([$v => 2]);
    expect($order['payment_status'])->toBe('paid');
    $received = receivedReturn($headers, $order, [[$order['items'][0]['id'], 1]]);

    $res = returnAction($received['id'], 'refund', ['method' => 'bkash', 'reference' => 'TRX123ABC', 'note' => 'Sent to customer'], 'accounts-manager')
        ->assertCreated();

    expect($res->json('data.status'))->toBe('refunded')
        ->and($res->json('data.refunds.0'))->toMatchArray(['method' => 'bkash', 'status' => 'completed', 'reference' => 'TRX123ABC'])
        ->and($res->json('data.refunds.0.amount.amount'))->toBe(100000)
        ->and(DB::table('refund_transactions')->value('provider'))->toBe('manual')
        ->and(DB::table('payments')->value('refunded_amount'))->toBe('1000.00')
        ->and(DB::table('payments')->value('status'))->toBe('partially_refunded')
        ->and(DB::table('refunds')->value('return_id'))->toBe(DB::table('returns')->value('id'));

    $admin = adminOrder($order['id']);
    expect($admin['payment_status'])->toBe('partially_refunded')
        ->and($admin['refunds'][0]['status'])->toBe('completed')
        ->and(customerOrder($headers, $order['id'])['display_status'])->toBe('Returned');

    // A second refund of the same return: the return is no longer received.
    returnAction($received['id'], 'refund', ['method' => 'cash'], 'accounts-manager')->assertStatus(409);
});

it('refuses a return refund above the return value', function () {
    [$v] = stockedVariants([5]);
    [$order, $headers] = deliveredOrder([$v => 2]);
    $received = receivedReturn($headers, $order, [[$order['items'][0]['id'], 1]]);

    returnAction($received['id'], 'refund', ['method' => 'cash', 'amount' => 100001], 'accounts-manager')
        ->assertStatus(422)->assertJsonPath('code', 'REFUND_EXCEEDS_RETURN');
    returnAction($received['id'], 'refund', ['method' => 'bkash'], 'accounts-manager')->assertStatus(422)->assertJsonValidationErrors('reference', 'errors');
});

it('replays an idempotent refund instead of refunding twice', function () {
    [$v] = stockedVariants([5]);
    [$order] = deliveredOrder([$v => 1]);
    $paymentId = $order['payment']['id'];
    $key = (string) Str::uuid();

    $first = refundPayment($paymentId, ['amount' => 50000, 'method' => 'nagad', 'reference' => 'NG-1'], $key)->assertCreated();
    $again = refundPayment($paymentId, ['amount' => 50000, 'method' => 'nagad', 'reference' => 'NG-1'], $key)->assertCreated();

    expect($again->json('data.id'))->toBe($first->json('data.id'))
        ->and($again->headers->get('Idempotent-Replayed'))->toBe('true')
        ->and(DB::table('refunds')->count())->toBe(1)
        ->and(DB::table('payments')->value('refunded_amount'))->toBe('500.00');
});

it('never refunds more than was collected, across several refunds', function () {
    [$v] = stockedVariants([5]);
    [$order] = deliveredOrder([$v => 1]);   // ৳1,060
    $paymentId = $order['payment']['id'];

    refundPayment($paymentId, ['amount' => 106001, 'method' => 'cash'])->assertStatus(422)
        ->assertJsonPath('code', 'REFUND_EXCEEDS_PAYMENT')->assertJsonPath('errors.refundable.amount', 106000);
    refundPayment($paymentId, ['amount' => 100000, 'method' => 'cash'])->assertCreated();
    refundPayment($paymentId, ['amount' => 6001, 'method' => 'cash'])->assertStatus(422)->assertJsonPath('errors.refundable.amount', 6000);
    refundPayment($paymentId, ['amount' => 6000, 'method' => 'cash'])->assertCreated();

    expect(DB::table('payments')->value('status'))->toBe('refunded')
        ->and(DB::table('payments')->value('refunded_amount'))->toBe('1060.00');
    refundPayment($paymentId, ['amount' => 1, 'method' => 'cash'])->assertStatus(409)->assertJsonPath('code', 'PAYMENT_NOT_COLLECTED');

    expect(adminOrder($order['id'])['display_status'])->toBe('Refunded');
});

it('refuses to refund a COD payment that was never collected, or through a gateway COD does not have', function () {
    [$v] = stockedVariants([5]);
    [$order] = confirmedOrder([$v => 1]);
    $paymentId = adminOrder($order['id'])['payment']['id'];

    refundPayment($paymentId, ['amount' => 100, 'method' => 'cash'])->assertStatus(409)->assertJsonPath('code', 'PAYMENT_NOT_COLLECTED');

    asRole('product-manager');
    [$v2] = stockedVariants([5], 'other');
    [$delivered] = deliveredOrder([$v2 => 1], '8801811223344');
    refundPayment($delivered['payment']['id'], ['amount' => 100, 'method' => 'original'])->assertStatus(422)->assertJsonPath('code', 'REFUND_METHOD_UNAVAILABLE');
});

it('guards the refund endpoints by permission and needs an Idempotency-Key', function () {
    [$v] = stockedVariants([5]);
    [$order] = deliveredOrder([$v => 1]);
    $paymentId = $order['payment']['id'];

    refundPayment($paymentId, ['amount' => 100, 'method' => 'cash'], null, 'order-manager')->assertForbidden();
    adminJson('POST', "/payments/{$paymentId}/refunds", ['amount' => 100, 'method' => 'cash'], [], 'accounts-manager')->assertStatus(400)
        ->assertJsonPath('code', 'IDEMPOTENCY_KEY_REQUIRED');
    adminJson('GET', '/refunds', [], [], 'delivery-manager')->assertForbidden();
});

it('lists refunds with their order and filters by status and date', function () {
    [$v] = stockedVariants([5]);
    [$order] = deliveredOrder([$v => 1]);
    refundPayment($order['payment']['id'], ['amount' => 5000, 'method' => 'cash', 'note' => 'Goodwill'])->assertCreated();

    $list = adminJson('GET', '/refunds?status=completed&date_from='.now()->toDateString(), [], [], 'accounts-manager')->assertOk();
    expect($list->json('data.0'))->toMatchArray(['method' => 'cash', 'note' => 'Goodwill', 'return_id' => null])
        ->and($list->json('data.0.order.order_number'))->toBe($order['order_number'])
        ->and($list->json('data.0.staff_name'))->not->toBeNull();
    expect(adminJson('GET', '/refunds?status=pending', [], [], 'accounts-manager')->json('data'))->toBe([]);
    expect(adminJson('GET', '/refunds?q='.$order['order_number'], [], [], 'accounts-manager')->json('data'))->toHaveCount(1);
});

it('sends a gateway refund after commit and completes it from the provider answer', function () {
    [$v] = stockedVariants([5]);
    [$order] = deliveredOrder([$v => 1]);
    // Pretend the order was paid online through a gateway provider.
    DB::table('payments')->update(['provider' => 'testpay', 'method' => 'bkash']);
    DB::table('payment_attempts')->insert([
        'payment_id' => DB::table('payments')->value('id'), 'provider' => 'testpay', 'provider_reference' => 'REF-1', 'provider_transaction_id' => 'TX-1',
        'amount' => '1060.00', 'status' => 'paid', 'created_at' => now(), 'updated_at' => now(),
    ]);
    $driver = Mockery::mock(PaymentGateway::class);
    $driver->shouldReceive('refund')->once()->andReturn(new GatewayRefundResult('completed', 'PR-9', ['ok' => true]));
    $registry = Mockery::mock(GatewayRegistry::class, [app()])->makePartial();
    $registry->shouldReceive('hasDriver')->with('testpay')->andReturnTrue();
    $registry->shouldReceive('driver')->with('testpay')->andReturn($driver);
    app()->instance(GatewayRegistry::class, $registry);
    Event::fake([RefundCompleted::class]);

    refundPayment($order['payment']['id'], ['amount' => 106000, 'method' => 'original'])->assertCreated()->assertJsonPath('data.status', 'pending');

    // The sync queue ran the job after commit.
    expect(DB::table('refunds')->value('status'))->toBe('completed')
        ->and(DB::table('refund_transactions')->value('provider_refund_id'))->toBe('PR-9')
        ->and(DB::table('payments')->value('status'))->toBe('refunded');
    Event::assertDispatched(RefundCompleted::class);
});

it('gives the amount back to the payment when the gateway refund fails', function () {
    [$v] = stockedVariants([5]);
    [$order] = deliveredOrder([$v => 1]);
    DB::table('payments')->update(['provider' => 'testpay']);
    $driver = Mockery::mock(PaymentGateway::class);
    $driver->shouldReceive('refund')->once()->andThrow(new RuntimeException('gateway down'));
    $registry = Mockery::mock(GatewayRegistry::class, [app()])->makePartial();
    $registry->shouldReceive('hasDriver')->andReturnTrue();
    $registry->shouldReceive('driver')->andReturn($driver);
    app()->instance(GatewayRegistry::class, $registry);

    refundPayment($order['payment']['id'], ['amount' => 1000, 'method' => 'original'])->assertCreated();

    expect(DB::table('refunds')->value('status'))->toBe('failed')
        ->and(DB::table('payments')->value('refunded_amount'))->toBe('0.00')
        ->and(DB::table('payments')->value('status'))->toBe('paid');
});
