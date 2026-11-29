<?php

require_once __DIR__.'/CheckoutHelpers.php';

use App\Modules\Cart\Contracts\CartReader;
use App\Modules\Cart\Contracts\PricedCart;
use App\Modules\Inventory\Contracts\RestockReason;
use App\Modules\Inventory\Contracts\StockLedger;
use App\Modules\Inventory\Contracts\StockLevel;
use App\Modules\Orders\Events\OrderPlaced;
use App\Modules\Orders\Support\OrderNumber;
use App\Modules\Promotions\Contracts\DiscountCalculator;
use App\Modules\Promotions\Contracts\DiscountDraft;
use App\Modules\Promotions\Contracts\DiscountResult;
use App\Platform\Money\Money;
use App\Platform\Settings\Settings;
use Carbon\CarbonInterface;
use Illuminate\Database\Query\Builder;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Event;

/*
| CHK-04: POST /checkout/place-order. APP_FLOW §8 in one transaction. Every variant is ৳1,000.
*/

/** Counts of every row place-order writes, to prove "nothing happened". */
function orderFootprint(): array
{
    return [
        'orders' => DB::table('orders')->count(),
        'order_items' => DB::table('order_items')->count(),
        'order_addresses' => DB::table('order_addresses')->count(),
        'vendor_orders' => DB::table('vendor_orders')->count(),
        'history' => DB::table('order_status_history')->count(),
        'payments' => DB::table('payments')->count(),
        'reservations' => DB::table('stock_reservations')->count(),
        'reserve_movements' => DB::table('stock_movements')->where('type', 'reserve')->count(),
        'reserved' => (int) DB::table('inventories')->sum('reserved'),
    ];
}

const NOTHING_PLACED = ['orders' => 0, 'order_items' => 0, 'order_addresses' => 0, 'vendor_orders' => 0, 'history' => 0,
    'payments' => 0, 'reservations' => 0, 'reserve_movements' => 0, 'reserved' => 0];

function cartLineCount(array $headers): int
{
    return count(cartCall('GET', '/cart', $headers)->json('data.items'));
}

describe('place-order: the happy paths', function () {
    it('places a guest COD order with frozen snapshots, a vendor order, a pending payment and a reservation', function () {
        Event::fake([OrderPlaced::class]);
        [$a, $b] = stockedVariants([5, 3]);
        $id = upazila('Savar');

        $res = placeOrderFor(asGuest(), [$a => 2, $b => 1], 'Savar')->assertCreated();

        $data = $res->json('data');
        expect($data['order']['order_number'])->toMatch(OrderNumber::PATTERN)
            ->and($data['order']['status'])->toBe('pending_confirmation')
            ->and($data['order']['display_status'])->toBe('Pending Confirmation')
            ->and($data['order']['grand_total'])->toBe(['amount' => 300000, 'currency' => 'BDT'])   // ৳3,000, free delivery over ৳2,000
            ->and($data['payment'])->toMatchArray(['method' => 'cod', 'status' => 'pending', 'redirect_url' => null, 'amount' => ['amount' => 300000, 'currency' => 'BDT']]);

        $order = DB::table('orders')->first();
        expect($order->public_id)->toBe($data['order']['id'])
            ->and($order->customer_id)->toBeNull()
            ->and($order->customer_name)->toBe('Tanvir Ahmed')
            ->and($order->customer_phone)->toBe('8801822334455')
            ->and($order->payment_method)->toBe('cod')
            ->and([$order->subtotal, $order->discount_total, $order->delivery_charge, $order->tax_total, $order->grand_total])->toBe(['3000.00', '0.00', '0.00', '0.00', '3000.00'])
            ->and($order->delivery_zone_code)->toBe('dhaka_suburbs')
            ->and($order->channel)->toBe('web')
            ->and($order->customer_note)->toBe('Call before coming');

        $items = DB::table('order_items')->orderBy('variant_id')->get();
        expect($items)->toHaveCount(2)
            ->and($items[0])->toMatchArray(['variant_id' => $a, 'sku' => 'STOCKED-0', 'name_en' => 'Stocked stocked', 'quantity' => 2, 'unit_price' => '1000.00', 'line_total' => '2000.00', 'discount_amount' => '0.00', 'tax_amount' => '0.00', 'returned_quantity' => 0])
            ->and($items[0]->variant_label_en)->toBe('V0');

        $vendorOrder = DB::table('vendor_orders')->first();
        expect(DB::table('vendor_orders')->count())->toBe(1)
            ->and($vendorOrder->sub_order_number)->toBe($order->order_number.'-1')
            ->and($vendorOrder->status)->toBe('pending_confirmation')
            ->and($vendorOrder->subtotal)->toBe('3000.00')
            ->and($vendorOrder->net_payable)->toBe('3000.00')
            ->and($items->pluck('vendor_order_id')->unique()->all())->toBe([$vendorOrder->id]);

        $address = DB::table('order_addresses')->where('order_id', $order->id)->first();
        expect($address)->toMatchArray(['recipient_name' => 'Tanvir Ahmed', 'phone' => '8801822334455', 'upazila_id' => $id,
            'upazila_name_en' => 'Savar', 'district_name_en' => 'Dhaka', 'division_name_en' => 'Dhaka', 'address_line' => 'Road 7, House 12', 'landmark' => 'Near the mosque'])
            ->and($address->upazila_name_bn)->not->toBe('');

        $payment = DB::table('payments')->first();
        expect($payment)->toMatchArray(['public_id' => $data['payment']['id'], 'order_id' => $order->id, 'method' => 'cod', 'provider' => 'cod', 'amount' => '3000.00', 'status' => 'pending'])
            ->and(DB::table('payment_attempts')->count())->toBe(0);

        expect(DB::table('order_status_history')->orderBy('id')->get(['machine', 'from_status', 'to_status', 'actor_type', 'actor_id'])->map(fn ($r) => (array) $r)->all())->toBe([
            ['machine' => 'order', 'from_status' => null, 'to_status' => 'pending_confirmation', 'actor_type' => 'customer', 'actor_id' => null],
            ['machine' => 'payment', 'from_status' => null, 'to_status' => 'pending', 'actor_type' => 'customer', 'actor_id' => null],
        ]);

        // COD holds stock without expiry, under the order's public id.
        $reservations = DB::table('stock_reservations')->orderBy('variant_id')->get();
        expect($reservations->map(fn ($r) => [$r->reference_type, $r->reference_id, $r->variant_id, $r->quantity, $r->status, $r->expires_at])->all())->toBe([
            ['order', $order->public_id, $a, 2, 'active', null],
            ['order', $order->public_id, $b, 1, 'active', null],
        ]);
        assertStockConsistent();

        expect(cartLineCount(asGuest()))->toBe(0)
            ->and(DB::table('audit_logs')->where('action', 'order.placed')->count())->toBe(1);
        Event::assertDispatchedTimes(OrderPlaced::class, 1);
        Event::assertDispatched(OrderPlaced::class, fn (OrderPlaced $e) => $e->orderPublicId === $order->public_id && $e->grandTotal === 300000 && $e->paymentMethod === 'cod');
    });

    it('places a signed-in COD order, taking name and phone from the account', function () {
        [$a] = stockedVariants([5]);
        [$customer, $headers] = customerWithToken('8801711223344');
        addLine(asGuest(), $a);   // a guest cart on the same device is not the customer's

        $res = placeOrderFor($headers, [$a => 1], 'Dhanmondi', ['customer' => ['name' => null, 'phone' => null]])->assertCreated();

        $order = DB::table('orders')->first();
        expect($order->customer_id)->toBe($customer->id)
            ->and($order->customer_name)->toBe('Cart Customer')
            ->and($order->customer_phone)->toBe('8801711223344')
            ->and($order->grand_total)->toBe('1060.00')   // ৳1,000 + ৳60 inside Dhaka
            ->and(DB::table('order_status_history')->where('machine', 'order')->value('actor_id'))->toBe($customer->id)
            ->and(DB::table('order_addresses')->value('recipient_name'))->toBe('Cart Customer')
            ->and($res->json('data.order.display_status'))->toBe('Pending Confirmation')
            ->and(cartLineCount($headers))->toBe(0)
            ->and(cartLineCount(asGuest()))->toBe(1);
    });

    it('keeps the totals invariant in poisha, with a coupon discount, VAT and the delivery fee', function () {
        [$a, $b, $c] = stockedVariants([9, 9, 9]);
        Settings::setMany(['vat_rate_bp' => 750, 'vat_inclusive' => false]);
        Settings::set('free_delivery_threshold', 99999999);
        DB::table('product_variants')->where('id', $b)->update(['selling_price' => '333.33']);
        DB::table('coupons')->insert(['code' => 'SAVE', 'name_en' => 'Save', 'name_bn' => 'সেভ', 'type' => 'fixed', 'value' => '100.01', 'created_at' => now(), 'updated_at' => now()]);   // the use is taken at place-order
        DB::table('carts')->insert(['guest_token_hash' => hash('sha256', guestToken()), 'coupon_code' => 'SAVE', 'last_activity_at' => now(), 'created_at' => now(), 'updated_at' => now()]);
        app()->bind(DiscountCalculator::class, fn () => new class implements DiscountCalculator
        {
            public function apply(DiscountDraft $draft): DiscountResult
            {
                return new DiscountResult(true, Money::fromPoisha(10001));
            }
        });

        placeOrderFor(asGuest(), [$a => 3, $b => 7, $c => 1], 'Debidwar')->assertCreated();

        $o = DB::table('orders')->first();
        $p = fn (string $decimal) => Money::fromDecimal($decimal)->poisha;
        $items = DB::table('order_items')->get();
        $sum = fn (string $col) => $items->sum(fn ($i) => $p($i->{$col}));

        expect($p($o->subtotal))->toBe($sum('line_total'))
            ->and($p($o->subtotal))->toBe(300000 + 7 * 33333 + 100000)
            ->and($p($o->discount_total))->toBe(10001)->and($sum('discount_amount'))->toBe(10001)
            ->and($p($o->tax_total))->toBe($sum('tax_amount'))->and($p($o->tax_total))->toBeGreaterThan(0)
            ->and($p($o->delivery_charge))->toBe(12000)
            ->and($p($o->grand_total))->toBe($p($o->subtotal) - $p($o->discount_total) + $p($o->delivery_charge) + $p($o->tax_total))
            ->and($o->coupon_code)->toBe('SAVE');
        foreach ($items as $i) {
            expect($p($i->line_total))->toBe($p($i->unit_price) * $i->quantity);
        }
        expect(DB::table('carts')->value('coupon_code'))->toBeNull();
    });

    it('freezes the snapshot: later catalogue changes do not touch the order', function () {
        [$a] = stockedVariants([5]);
        placeOrderFor(asGuest(), [$a => 1])->assertCreated();

        DB::table('product_variants')->where('id', $a)->update(['selling_price' => '1.00', 'sku' => 'CHANGED']);
        DB::table('products')->update(['name_en' => 'Renamed']);

        expect(DB::table('order_items')->first())->toMatchArray(['sku' => 'STOCKED-0', 'name_en' => 'Stocked stocked', 'unit_price' => '1000.00']);
    });
});

describe('place-order: refusals that change nothing', function () {
    it('rejects a total that changed since the quote, returning the new quote', function () {
        [$a] = stockedVariants([5]);
        addLine(asGuest(), $a);
        $id = upazila();
        $old = quote(asGuest(), $id)->json('data.grand_total.amount');
        setSellingPrice($a, '900.00');

        $res = placeOrder(asGuest(), orderBody($id, $old))->assertStatus(409)->assertJsonPath('code', 'CHECKOUT_TOTAL_CHANGED');

        expect($res->json('errors.expected_total.amount'))->toBe(106000)
            ->and($res->json('errors.quote.grand_total.amount'))->toBe(96000)
            ->and($res->json('errors.quote.lines.0.unit_price.amount'))->toBe(90000)
            ->and(orderFootprint())->toBe(NOTHING_PLACED)
            ->and(cartLineCount(asGuest()))->toBe(1);

        placeOrder(asGuest(), orderBody($id, 96000))->assertCreated();
    });

    it('rejects COD above the COD limit', function () {
        [$a] = stockedVariants([5]);
        Settings::set('cod_limit', 150000);

        $res = placeOrderFor(asGuest(), [$a => 2])->assertStatus(422)->assertJsonPath('code', 'COD_NOT_AVAILABLE');

        expect($res->json('errors.reasons'))->toBe(['order_value_above_limit'])
            ->and($res->json('errors.cod_limit.amount'))->toBe(150000)
            ->and(orderFootprint())->toBe(NOTHING_PLACED)
            ->and(cartLineCount(asGuest()))->toBe(1);
    });

    it('rejects online methods cleanly while launch is COD only', function (string $method) {
        [$a] = stockedVariants([5]);
        $res = placeOrderFor(asGuest(), [$a => 1], 'Dhanmondi', ['payment_method' => $method])->assertStatus(422)->assertJsonPath('code', 'PAYMENT_METHOD_UNAVAILABLE');

        expect($res->json('errors.payment_method'))->toBe($method)->and(orderFootprint())->toBe(NOTHING_PLACED);
    })->with(['bkash', 'nagad', 'card']);

    it('rejects an empty cart, an unserviceable area, a missing key and bad input', function () {
        $id = upazila();
        placeOrder(asGuest(), orderBody($id, 0))->assertStatus(422)->assertJsonPath('code', 'CART_EMPTY');

        [$a] = stockedVariants([5]);
        addLine(asGuest(), $a);
        placeOrder(asGuest(), orderBody(999999, 106000, ['address' => ['upazila_id' => 999999]]))->assertStatus(422)->assertJsonPath('code', 'LOCATION_NOT_SERVICEABLE');
        cartCall('POST', '/checkout/place-order', asGuest(), orderBody($id, 106000))->assertStatus(400)->assertJsonPath('code', 'IDEMPOTENCY_KEY_REQUIRED');

        $bad = placeOrder(asGuest(), orderBody($id, 106000, ['customer' => ['phone' => '12345', 'name' => ''], 'address' => ['address_line' => ''], 'expected_total' => ['amount' => 10.5, 'currency' => 'USD']]))
            ->assertStatus(422)->assertJsonPath('code', 'VALIDATION_FAILED');
        expect(array_keys($bad->json('errors')))->toContain('customer.name', 'customer.phone', 'address.address_line', 'expected_total.amount', 'expected_total.currency');

        cartCall('POST', '/checkout/place-order', ['Authorization' => 'Bearer nonsense', 'Idempotency-Key' => 'k-1'], orderBody($id, 106000))->assertStatus(401);
        expect(orderFootprint())->toBe(NOTHING_PLACED)->and(cartLineCount(asGuest()))->toBe(1);
    });

    it('rolls everything back when stock runs out at reservation: no order, no reservation, no payment, cart intact', function () {
        [$a, $b] = stockedVariants([5, 5]);
        addLine(asGuest(), $a, 2);
        addLine(asGuest(), $b, 1);
        $id = upazila();
        $total = quote(asGuest(), $id)->json('data.grand_total.amount');

        // Another buyer takes B's stock between the quote and the reservation (inside the place-order transaction).
        $real = app(StockLedger::class);
        app()->instance(StockLedger::class, new class($real, $b) implements StockLedger
        {
            public function __construct(private StockLedger $inner, private int $steal) {}

            public function reserve(array $lines, string $referenceType, string $referenceId, ?CarbonInterface $expiresAt = null): array
            {
                $this->inner->reserve([$this->steal => 5], 'order', 'SOMEONE-ELSE');

                return $this->inner->reserve($lines, $referenceType, $referenceId, $expiresAt);
            }

            public function release(string $t, string $i): int
            {
                return $this->inner->release($t, $i);
            }

            public function expire(string $t, string $i): int
            {
                return $this->inner->expire($t, $i);
            }

            public function expiredReferences(CarbonInterface $now, int $limit = 200): array
            {
                return $this->inner->expiredReferences($now, $limit);
            }

            public function commit(string $t, string $i): int
            {
                return $this->inner->commit($t, $i);
            }

            public function restock(int $v, int $q, RestockReason $r, ?string $t = null, ?string $i = null, ?int $s = null, ?string $n = null): StockLevel
            {
                return $this->inner->restock($v, $q, $r, $t, $i, $s, $n);
            }

            public function recordDamage(int $v, int $q, string $t, string $i, ?int $s = null, ?string $n = null): StockLevel
            {
                return $this->inner->recordDamage($v, $q, $t, $i, $s, $n);
            }

            public function adjust(int $v, int $d, string $r, ?int $s = null): StockLevel
            {
                return $this->inner->adjust($v, $d, $r, $s);
            }

            public function available(array $ids): array
            {
                return $this->inner->available($ids);
            }

            public function inStockVariantIds(): Builder
            {
                return $this->inner->inStockVariantIds();
            }

            public function variantsHoldingStock(array $ids): array
            {
                return $this->inner->variantsHoldingStock($ids);
            }

            public function ensureCounters(array $ids): void
            {
                $this->inner->ensureCounters($ids);
            }
        });

        $res = placeOrder(asGuest(), orderBody($id, $total))->assertStatus(409)->assertJsonPath('code', 'OUT_OF_STOCK');

        // The thief's reservation was inside the same transaction, so it is gone too: the database is as before.
        expect($res->json('errors.lines'))->toBe([['variant_id' => $b, 'requested' => 1, 'available' => 0]])
            ->and(orderFootprint())->toBe(NOTHING_PLACED)
            ->and(cartLineCount(asGuest()))->toBe(2);
        assertStockConsistent();
    });

    it('rolls back the order, payment and reservation when a later step fails', function () {
        [$a] = stockedVariants([5]);
        addLine(asGuest(), $a, 2);
        $id = upazila();
        $total = quote(asGuest(), $id)->json('data.grand_total.amount');

        $real = app(CartReader::class);
        $seen = new ArrayObject;
        app()->instance(CartReader::class, new class($real, $seen) implements CartReader
        {
            public function __construct(private CartReader $inner, private ArrayObject $seen) {}

            public function forRequest(Request $r): PricedCart
            {
                return $this->inner->forRequest($r);
            }

            public function forCustomer(int $id): PricedCart
            {
                return $this->inner->forCustomer($id);
            }

            public function forCheckout(Request $r): PricedCart
            {
                return $this->inner->forCheckout($r);
            }

            public function clearForRequest(Request $r): void
            {
                $this->seen['in_flight'] = [DB::table('orders')->count(), DB::table('payments')->count(), DB::table('stock_reservations')->count()];

                throw new RuntimeException('disk full');
            }
        });

        Event::fake([OrderPlaced::class]);
        placeOrder(asGuest(), orderBody($id, $total))->assertStatus(500);

        // The order, its payment and the reservation existed when the last step failed...
        expect($seen['in_flight'])->toBe([1, 1, 1]);
        // ...and none of it survives. No event either: it waits for a commit that never came.
        expect(orderFootprint())->toBe(NOTHING_PLACED)->and(cartLineCount(asGuest()))->toBe(1);
        Event::assertNotDispatched(OrderPlaced::class);
        assertStockConsistent();
    });
});

describe('place-order: idempotency', function () {
    it('replays the same order for a retried request and creates nothing twice', function () {
        Event::fake([OrderPlaced::class]);
        [$a] = stockedVariants([5]);
        addLine(asGuest(), $a, 2);
        $id = upazila();
        $body = orderBody($id, quote(asGuest(), $id)->json('data.grand_total.amount'));

        $first = placeOrder(asGuest(), $body, 'retry-key-1')->assertCreated();
        $again = placeOrder(asGuest(), $body, 'retry-key-1')->assertCreated()->assertHeader('Idempotent-Replayed', 'true');

        expect($again->json('data'))->toBe($first->json('data'))
            ->and(orderFootprint())->toMatchArray(['orders' => 1, 'payments' => 1, 'reservations' => 1, 'reserve_movements' => 1, 'reserved' => 2]);
        Event::assertDispatchedTimes(OrderPlaced::class, 1);

        // A new key is a new request: the cart is empty now.
        placeOrder(asGuest(), $body, 'retry-key-2')->assertStatus(422)->assertJsonPath('code', 'CART_EMPTY');
        // The same key with another body is refused.
        placeOrder(asGuest(), orderBody($id, 1), 'retry-key-1')->assertStatus(422)->assertJsonPath('code', 'IDEMPOTENCY_KEY_REUSED');
    });

    it('scopes keys to the caller: another guest with the same key places their own order', function () {
        [$a] = stockedVariants([5]);
        placeOrderFor(asGuest('a'), [$a => 1])->assertCreated();
        addLine(asGuest('b'), $a, 1);
        $id = upazila();

        placeOrder(asGuest('a'), orderBody($id, 106000), 'shared')->assertStatus(422);   // a's cart is empty
        placeOrder(asGuest('b'), orderBody($id, 106000), 'shared')->assertCreated();

        expect(DB::table('orders')->count())->toBe(2);
    });
});
