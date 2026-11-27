<?php

require_once __DIR__.'/OrderHelpers.php';

use App\Modules\Orders\Contracts\Actor;
use App\Modules\Orders\Contracts\OrderLifecycle;
use App\Modules\Orders\Contracts\OrderStatus as S;
use App\Modules\Orders\Events\OrderCancelled;
use App\Modules\Orders\Events\OrderConfirmed;
use App\Modules\Orders\Support\OrderTransitions;
use App\Platform\Http\ApiException;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Event;

/*
| ORD-02: OrderLifecycle::transition() on MySQL, for every from/to pair of the order machine.
*/

it('applies every legal move and refuses every illegal one, leaving no trace', function (S $from, S $to) {
    [$id, $publicId] = bareOrder($from->value);
    $lifecycle = app(OrderLifecycle::class);

    if (OrderTransitions::allows($from, $to)) {
        expect($lifecycle->transition($publicId, $to, Actor::staff(7), 'by test'))->toBe($to)
            ->and(DB::table('orders')->where('id', $id)->value('status'))->toBe($to->value)
            ->and(DB::table('vendor_orders')->where('order_id', $id)->value('status'))->toBe($to->value)
            ->and((array) DB::table('order_status_history')->where('order_id', $id)->first(['machine', 'from_status', 'to_status', 'actor_type', 'actor_id', 'note']))
            ->toBe(['machine' => 'order', 'from_status' => $from->value, 'to_status' => $to->value, 'actor_type' => 'staff', 'actor_id' => 7, 'note' => 'by test'])
            ->and(DB::table('audit_logs')->where('action', 'order.status_changed')->count())->toBe(1);

        return;
    }

    try {
        $lifecycle->transition($publicId, $to, Actor::system());
        $this->fail("{$from->value} -> {$to->value} should be refused");
    } catch (ApiException $e) {
        expect($e->errorCode)->toBe('INVALID_STATUS_TRANSITION')->and($e->status)->toBe(409)
            ->and($e->errors)->toBe(['from' => $from->value, 'to' => $to->value]);
    }
    expect(DB::table('orders')->where('id', $id)->value('status'))->toBe($from->value)
        ->and(DB::table('order_status_history')->count())->toBe(0)
        ->and(DB::table('audit_logs')->count())->toBe(0);
})->with(function () {
    foreach (S::cases() as $from) {
        foreach (S::cases() as $to) {
            yield "{$from->value} -> {$to->value}" => [$from, $to];
        }
    }
});

it('stamps confirmation and cancellation and dispatches their events after commit', function () {
    Event::fake([OrderConfirmed::class, OrderCancelled::class]);
    [$id, $publicId] = bareOrder('pending_confirmation');
    $lifecycle = app(OrderLifecycle::class);

    $lifecycle->transition($publicId, S::Confirmed, Actor::staff(1));
    $lifecycle->transition($publicId, S::Cancelled, Actor::customer(null), 'Changed my mind');

    $order = DB::table('orders')->find($id);
    expect($order->confirmed_at)->not->toBeNull()
        ->and($order->cancelled_at)->not->toBeNull()
        ->and($order->cancel_reason)->toBe('Changed my mind')
        ->and($lifecycle->statusOf($publicId))->toBe(S::Cancelled)
        ->and($lifecycle->statusOf('nope'))->toBeNull();
    Event::assertDispatched(OrderConfirmed::class, fn ($e) => $e->orderId === $id && $e->fromStatus === 'pending_confirmation');
    Event::assertDispatched(OrderCancelled::class, fn ($e) => $e->orderId === $id && $e->fromStatus === 'confirmed' && $e->reason === 'Changed my mind');
});

it('does not dispatch the event when the surrounding transaction rolls back', function () {
    Event::fake([OrderConfirmed::class]);
    [, $publicId] = bareOrder('pending_confirmation');

    try {
        DB::transaction(function () use ($publicId) {
            app(OrderLifecycle::class)->transition($publicId, S::Confirmed, Actor::system());
            throw new RuntimeException('rollback');
        });
    } catch (RuntimeException) {
    }

    Event::assertNotDispatched(OrderConfirmed::class);
    expect(app(OrderLifecycle::class)->statusOf($publicId))->toBe(S::PendingConfirmation);
});

it('refuses a move from a status the caller no longer sees (compare-and-set), and an unknown order', function () {
    [, $publicId] = bareOrder('pending_confirmation');
    $lifecycle = app(OrderLifecycle::class);

    expect(fn () => $lifecycle->transition($publicId, S::Cancelled, Actor::system(), null, S::PendingPayment))
        ->toThrow(fn (ApiException $e) => expect($e->errorCode)->toBe('INVALID_STATUS_TRANSITION'));
    expect(fn () => $lifecycle->transition('01UNKNOWN', S::Confirmed, Actor::system()))
        ->toThrow(fn (ApiException $e) => expect([$e->errorCode, $e->status])->toBe(['NOT_FOUND', 404]));

    // A second, concurrent mover loses: the first has already left pending_confirmation.
    $lifecycle->transition($publicId, S::Cancelled, Actor::system());
    expect(fn () => $lifecycle->transition($publicId, S::Confirmed, Actor::system()))
        ->toThrow(fn (ApiException $e) => expect($e->errors)->toBe(['from' => 'cancelled', 'to' => 'confirmed']));
});
