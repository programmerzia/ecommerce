<?php

require_once __DIR__.'/../Orders/OrderHelpers.php';

use App\Modules\Inventory\Contracts\StockLedger;
use App\Modules\Orders\Events\OrderPlaced;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Event;

/*
| CHK-04 gaps: stock that changes between the quote and the placement, unsellable products in the cart at placement.
| (Missing key, same key with another body, unknown upazila, wrong currency and a stock race at reservation are
| covered in PlaceOrderTest.php.)
*/

/** Row counts of what place-order writes, to prove nothing was placed. */
function gapPlacedRows(): array
{
    return [
        'orders' => DB::table('orders')->count(),
        'payments' => DB::table('payments')->count(),
        'reservations' => DB::table('stock_reservations')->count(),
        'reserved' => (int) DB::table('inventories')->sum('reserved'),
    ];
}

it('refuses a placement when stock fell after the quote, placing nothing and keeping the cart', function () {
    [$a] = stockedVariants([5]);
    addLine(asGuest(), $a, 3);
    $id = upazila();
    $total = quote(asGuest(), $id)->assertOk()->json('data.grand_total.amount');

    app(StockLedger::class)->adjust($a, -4, 'Count correction');   // 5 on hand, now 1
    $before = gapPlacedRows();
    Event::fake([OrderPlaced::class]);

    $res = placeOrder(asGuest(), orderBody($id, $total))->assertStatus(409);

    // The cart is clamped to what is left, so the quote the customer is shown no longer matches what they agreed to.
    expect($res->json('code'))->toBe('CHECKOUT_TOTAL_CHANGED')
        ->and($res->json('errors.quote.lines.0.quantity'))->toBe(1)
        ->and($res->json('errors.quote.grand_total.amount'))->toBe(106000)
        ->and(gapPlacedRows())->toBe($before)
        ->and(cartCall('GET', '/cart', asGuest())->json('data.items.0.quantity'))->toBe(1);
    Event::assertNotDispatched(OrderPlaced::class);
    assertStockConsistent();

    // The customer can place the order for what is left, at the new total.
    $newTotal = quote(asGuest(), $id)->assertOk()->json('data.grand_total.amount');
    placeOrder(asGuest(), orderBody($id, $newTotal))->assertCreated();
    assertStockConsistent();
});

it('refuses a placement when a product in the cart was unpublished since it was added, placing nothing', function (string $field, $value) {
    [$a] = stockedVariants([5]);
    addLine(asGuest(), $a);
    $id = upazila();
    $total = quote(asGuest(), $id)->assertOk()->json('data.grand_total.amount');

    if ($field === 'product') {
        DB::table('products')->where('id', DB::table('product_variants')->where('id', $a)->value('product_id'))->update(['status' => $value]);
    } else {
        DB::table('product_variants')->where('id', $a)->update(['is_active' => $value]);
    }
    $before = gapPlacedRows();

    placeOrder(asGuest(), orderBody($id, $total))->assertStatus(422)->assertJsonPath('code', 'CART_EMPTY');

    expect(gapPlacedRows())->toBe($before)->and(availableOf($a))->toBe(5);
    assertStockConsistent();
})->with([
    'product drafted' => ['product', 'draft'],
    'variant switched off' => ['variant', false],
]);
