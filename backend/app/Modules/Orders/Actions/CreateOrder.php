<?php

namespace App\Modules\Orders\Actions;

use App\Modules\Orders\Contracts\NewOrder;
use App\Modules\Orders\Contracts\NewOrderItem;
use App\Modules\Orders\Contracts\OrderHistory;
use App\Modules\Orders\Contracts\OrderWriter;
use App\Modules\Orders\Contracts\PlacedOrder;
use App\Modules\Orders\Events\OrderPlaced;
use App\Modules\Orders\Jobs\CopyOrderItemImages;
use App\Modules\Orders\Models\Order;
use App\Modules\Orders\Models\OrderAddress;
use App\Modules\Orders\Models\OrderItem;
use App\Modules\Orders\Models\VendorOrder;
use App\Modules\Orders\Support\OrderDisplayStatus;
use App\Modules\Orders\Support\OrderNumber;
use App\Platform\Audit\Audit;
use App\Platform\Money\Money;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Facades\DB;
use LogicException;

/** OrderWriter: see the contract. Runs inside the caller's transaction (place-order) as a savepoint. */
class CreateOrder implements OrderWriter
{
    private const NUMBER_ATTEMPTS = 5;

    public function __construct(private OrderHistory $history) {}

    public function create(NewOrder $draft): PlacedOrder
    {
        $this->assertTotals($draft);

        return DB::transaction(function () use ($draft) {
            $now = now();
            $order = $this->insertOrder($draft, $now);

            $vendorOrders = $this->insertVendorOrders($order, $draft);

            $copies = [];
            foreach ($draft->items as $item) {
                $target = $item->sourceImagePath === null ? null : 'orders/'.$order->public_id.'/'.basename($item->sourceImagePath);
                $row = OrderItem::query()->create([
                    'order_id' => $order->id,
                    'vendor_order_id' => $vendorOrders[$item->vendorId],
                    'product_id' => $item->productId,
                    'variant_id' => $item->variantId,
                    'sku' => $item->sku,
                    'name_en' => $item->nameEn,
                    'name_bn' => $item->nameBn,
                    'variant_label_en' => $item->variantLabelEn,
                    'variant_label_bn' => $item->variantLabelBn,
                    'image_path' => $target,
                    'quantity' => $item->quantity,
                    'unit_price' => $item->unitPrice,
                    'purchase_cost' => $item->purchaseCost,
                    'discount_amount' => $item->discountAmount,
                    'tax_amount' => $item->taxAmount,
                    'line_total' => $item->lineTotal,
                ]);
                if ($target !== null) {
                    $copies[] = ['item_id' => $row->id, 'from' => $item->sourceImagePath, 'to' => $target];
                }
            }

            $a = $draft->address;
            OrderAddress::query()->create([
                'order_id' => $order->id,
                'recipient_name' => $a->recipientName,
                'phone' => $a->phone,
                'division_id' => $a->divisionId,
                'district_id' => $a->districtId,
                'upazila_id' => $a->upazilaId,
                'division_name_en' => $a->divisionNameEn,
                'division_name_bn' => $a->divisionNameBn,
                'district_name_en' => $a->districtNameEn,
                'district_name_bn' => $a->districtNameBn,
                'upazila_name_en' => $a->upazilaNameEn,
                'upazila_name_bn' => $a->upazilaNameBn,
                'address_line' => $a->addressLine,
                'landmark' => $a->landmark,
            ]);

            $this->history->record($order->id, OrderHistory::MACHINE_ORDER, null, $draft->status->value, $draft->actor, __('Order placed'));

            Audit::record('order.placed', $order, null, [
                'order_number' => $order->order_number,
                'status' => $draft->status->value,
                'payment_method' => $draft->paymentMethod,
                'grand_total' => $draft->grandTotal->poisha,
            ]);

            if ($copies !== []) {
                // Copy right after commit so the order pictures exist as soon as the customer sees the order (they
                // 404, and the browser blocks the response, until the copy has run). A copy that fails here falls back
                // to the queue, which retries it.
                DB::afterCommit(function () use ($copies): void {
                    try {
                        (new CopyOrderItemImages($copies))->handle();
                    } catch (\Throwable) {
                        CopyOrderItemImages::dispatch($copies);
                    }
                });
            }

            OrderPlaced::dispatch(
                $order->id, $order->public_id, $order->order_number, $draft->status->value, $draft->paymentMethod,
                $draft->grandTotal->poisha, $draft->customerId, $draft->customerPhone,
            );

            return new PlacedOrder(
                id: $order->id,
                publicId: $order->public_id,
                orderNumber: $order->order_number,
                status: $draft->status,
                displayStatus: OrderDisplayStatus::for($draft->status->value),
                grandTotal: $draft->grandTotal,
                placedAt: $now,
            );
        });
    }

    public function findByIdempotencyKey(string $fingerprint): ?PlacedOrder
    {
        $order = Order::query()->where('idempotency_key_hash', $fingerprint)
            ->first(['id', 'public_id', 'order_number', 'status', 'grand_total', 'placed_at']);

        return $order === null ? null : new PlacedOrder(
            id: $order->id,
            publicId: $order->public_id,
            orderNumber: $order->order_number,
            status: $order->status,
            displayStatus: OrderDisplayStatus::for($order->status->value),
            grandTotal: $order->grand_total,
            placedAt: $order->placed_at,
        );
    }

    private function insertOrder(NewOrder $d, $now): Order
    {
        for ($attempt = 1; ; $attempt++) {
            try {
                // A savepoint per try: a duplicate order number rolls back only this insert.
                return DB::transaction(fn () => Order::query()->create([
                    'public_id' => $d->publicId,
                    'order_number' => OrderNumber::generate(),
                    'idempotency_key_hash' => $d->idempotencyKeyHash,
                    'customer_id' => $d->customerId,
                    'customer_name' => $d->customerName,
                    'customer_phone' => $d->customerPhone,
                    'customer_email' => $d->customerEmail,
                    'status' => $d->status,
                    'payment_method' => $d->paymentMethod,
                    'subtotal' => $d->subtotal,
                    'discount_total' => $d->discountTotal,
                    'delivery_charge' => $d->deliveryCharge,
                    'tax_total' => $d->taxTotal,
                    'grand_total' => $d->grandTotal,
                    'tax_inclusive' => $d->taxInclusive,
                    'vat_rate_bp' => $d->vatRateBp,
                    'coupon_code' => $d->couponCode,
                    'delivery_zone_code' => $d->deliveryZoneCode,
                    'channel' => $d->channel,
                    'customer_note' => $d->customerNote,
                    'placed_at' => $now,
                ]));
            } catch (UniqueConstraintViolationException $e) {
                if ($attempt >= self::NUMBER_ATTEMPTS || ! str_contains($e->getMessage(), 'order_number')) {
                    throw $e;
                }
            }
        }
    }

    /**
     * One vendor order per vendor, numbered `{order_number}-1`, `-2` ... in ascending vendor id. Goods amounts
     * are the sums of that vendor's items; the delivery charge sits on the first vendor order. Commission is 0
     * until commission rules exist (MKT); net payable = subtotal - discount - commission.
     *
     * @return array<int, int> vendor id => vendor order id
     */
    private function insertVendorOrders(Order $order, NewOrder $draft): array
    {
        $byVendor = [];
        foreach ($draft->items as $item) {
            $byVendor[$item->vendorId][] = $item;
        }
        ksort($byVendor);

        $ids = [];
        $n = 0;
        foreach ($byVendor as $vendorId => $items) {
            $sum = fn (callable $f) => array_reduce($items, fn (Money $c, NewOrderItem $i) => $c->plus($f($i)), Money::zero());
            $subtotal = $sum(fn (NewOrderItem $i) => $i->lineTotal);
            $discount = $sum(fn (NewOrderItem $i) => $i->discountAmount);
            $commission = Money::zero();

            $ids[$vendorId] = VendorOrder::query()->create([
                'order_id' => $order->id,
                'vendor_id' => $vendorId,
                'sub_order_number' => $order->order_number.'-'.(++$n),
                'status' => $draft->status,
                'subtotal' => $subtotal,
                'discount_total' => $discount,
                'delivery_charge' => $n === 1 ? $draft->deliveryCharge : Money::zero(),
                'tax_total' => $sum(fn (NewOrderItem $i) => $i->taxAmount),
                'commission_bps' => 0,
                'commission_amount' => $commission,
                'net_payable' => $subtotal->minus($discount)->minus($commission),
            ])->id;
        }

        return $ids;
    }

    private function assertTotals(NewOrder $d): void
    {
        if ($d->items === []) {
            throw new LogicException('An order needs at least one item.');
        }

        $subtotal = Money::zero();
        $discount = Money::zero();
        $tax = Money::zero();
        foreach ($d->items as $item) {
            if ($item->quantity < 1 || ! $item->unitPrice->times($item->quantity)->equals($item->lineTotal)) {
                throw new LogicException("Line total of {$item->sku} is not unit price x quantity.");
            }
            $subtotal = $subtotal->plus($item->lineTotal);
            $discount = $discount->plus($item->discountAmount);
            $tax = $tax->plus($item->taxAmount);
        }

        // VAT-inclusive prices already contain the tax: it is reported, not added.
        $grand = $d->subtotal->minus($d->discountTotal)->plus($d->deliveryCharge)->plus($d->taxInclusive ? Money::zero() : $d->taxTotal);
        if (! $subtotal->equals($d->subtotal) || ! $discount->equals($d->discountTotal) || ! $tax->equals($d->taxTotal) || ! $grand->equals($d->grandTotal)) {
            throw new LogicException('Order totals do not add up.');
        }
    }
}
