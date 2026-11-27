<?php

require_once __DIR__.'/../Orders/OrderHelpers.php';

use App\Modules\Orders\Contracts\Actor;
use App\Modules\Payments\Contracts\OrderPayments;
use App\Modules\Payments\Contracts\PaymentIntent;
use App\Modules\Payments\Contracts\PaymentStatus as S;
use App\Modules\Payments\Gateways\CashOnDeliveryGateway;
use App\Modules\Payments\Support\PaymentTransitions;
use App\Platform\Http\ApiException;
use App\Platform\Money\Money;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

/*
| PAY-01: the COD driver and the payment state machine, with history in the order's timeline.
*/

function codPayment(): array
{
    [$orderId, $orderPublicId] = bareOrder();
    $payment = app(OrderPayments::class)->start(new PaymentIntent((string) Str::ulid(), $orderId, $orderPublicId, 'ORD-X', 'cod', Money::fromPoisha(10000), '8801711000000', Actor::customer(null)));

    return [$orderId, $payment];
}

it('starts a COD payment as pending, with no attempt and a history row', function () {
    [$orderId, $payment] = codPayment();

    expect($payment->status)->toBe(S::Pending)->and($payment->redirectUrl)->toBeNull()->and($payment->method)->toBe('cod')
        ->and(DB::table('payments')->first())->toMatchArray(['order_id' => $orderId, 'method' => 'cod', 'provider' => 'cod', 'amount' => '100.00', 'status' => 'pending', 'refunded_amount' => '0.00', 'paid_at' => null])
        ->and(DB::table('payment_attempts')->count())->toBe(0)
        ->and((array) DB::table('order_status_history')->first(['machine', 'from_status', 'to_status']))->toBe(['machine' => 'payment', 'from_status' => null, 'to_status' => 'pending'])
        ->and(app(OrderPayments::class)->forOrders([$orderId])[$orderId]->publicId)->toBe($payment->publicId);
});

it('refuses a method that is disabled or has no driver', function (string $method) {
    [$orderId, $publicId] = bareOrder();
    app(OrderPayments::class)->start(new PaymentIntent((string) Str::ulid(), $orderId, $publicId, 'ORD-X', $method, Money::fromPoisha(100), '8801711000000', Actor::system()));
})->with(['bkash', 'paypal'])->throws(ApiException::class, 'This payment method is not available.');

it('treats an enabled online method without a driver as unavailable', function () {
    config(['payments.methods.bkash.enabled' => true, 'payments.methods.bkash.provider' => 'sslcommerz']);

    expect(app(OrderPayments::class)->method('bkash')->enabled)->toBeFalse()
        ->and(app(OrderPayments::class)->method('cod')->enabled)->toBeTrue();
});

it('moves a payment along every legal edge and refuses every illegal one', function (S $from, S $to) {
    [$orderId, $payment] = codPayment();
    DB::table('payments')->update(['status' => $from->value]);
    DB::table('order_status_history')->delete();
    $payments = app(OrderPayments::class);

    if (PaymentTransitions::allows($from, $to)) {
        expect($payments->transition($payment->publicId, $to, Actor::system(), 'test'))->toBe($to)
            ->and(DB::table('payments')->value('status'))->toBe($to->value)
            ->and((array) DB::table('order_status_history')->first(['order_id', 'machine', 'from_status', 'to_status', 'actor_type']))
            ->toBe(['order_id' => $orderId, 'machine' => 'payment', 'from_status' => $from->value, 'to_status' => $to->value, 'actor_type' => 'system']);
        if ($to === S::Paid) {
            expect(DB::table('payments')->value('paid_at'))->not->toBeNull();
        }

        return;
    }

    expect(fn () => $payments->transition($payment->publicId, $to, Actor::system()))
        ->toThrow(fn (ApiException $e) => expect([$e->errorCode, $e->status])->toBe(['INVALID_STATUS_TRANSITION', 409]));
    expect(DB::table('payments')->value('status'))->toBe($from->value)->and(DB::table('order_status_history')->count())->toBe(0);
})->with(function () {
    foreach (S::cases() as $from) {
        foreach (S::cases() as $to) {
            yield "{$from->value} -> {$to->value}" => [$from, $to];
        }
    }
});

it('has a COD driver that only knows how to start', function () {
    $cod = new CashOnDeliveryGateway;

    expect($cod->query('anything')->status)->toBe(S::Pending)
        ->and(fn () => $cod->handleCallback([], []))->toThrow(LogicException::class)
        ->and(fn () => $cod->handleReturn([]))->toThrow(LogicException::class);
});
