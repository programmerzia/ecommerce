<?php

require_once __DIR__.'/../Orders/OrderHelpers.php';

use App\Modules\Orders\Events\OrderCancelled;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Event;

/*
| INV-04 gap: a COD order (pending_confirmation) whose hold somehow has an expiry in the past is not cancelled by
| the sweep. The sweep only cancels unpaid online orders (pending_payment).
*/

it('does not cancel a pending_confirmation (COD) order when its hold is past expires_at', function () {
    [$a] = stockedVariants([10]);
    $cod = placedOrder(asGuest(), [$a => 3]);
    DB::table('stock_reservations')->where('reference_id', $cod['id'])->update(['expires_at' => now()->subMinute()]);

    Event::fake([OrderCancelled::class]);
    $this->artisan('inventory:expire-reservations')->assertSuccessful();

    expect(DB::table('orders')->value('status'))->toBe('pending_confirmation')
        ->and(DB::table('payments')->value('status'))->toBe('pending')
        ->and(DB::table('order_status_history')->where('machine', 'order')->count())->toBe(1)
        ->and(DB::table('orders')->value('cancelled_at'))->toBeNull();
    Event::assertNotDispatched(OrderCancelled::class);
    assertStockConsistent();
});
