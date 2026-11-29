<?php

namespace App\Modules\Orders\Support;

use App\Modules\Orders\Actions\CancelOrder;
use App\Modules\Orders\Models\Order;
use App\Modules\Orders\Models\OrderAddress;
use App\Modules\Orders\Models\OrderItem;
use App\Modules\Payments\Contracts\RefundView;
use App\Modules\Payments\Contracts\StartedPayment;
use App\Modules\Returns\Contracts\ReturnWindow;
use App\Modules\Shipping\Contracts\ShipmentEventView;
use App\Modules\Shipping\Contracts\ShipmentView;
use App\Platform\Media\Media;

/**
 * The JSON fragments the order resources share (customer and admin). Nothing here reads `purchase_cost`,
 * and the history rows are turned into the timeline without their actors.
 */
final class OrderPresenter
{
    /** @return list<array{display_status: string, occurred_at: string, note: ?string}> */
    public static function timeline(Order $order): array
    {
        return OrderTimeline::build($order->getRelation('history')->map(fn ($h) => [
            'machine' => $h->machine, 'to_status' => $h->to_status, 'created_at' => $h->created_at, 'note' => $h->note,
        ])->all());
    }

    /** The label the customer sees: the last timeline entry (the four machines replayed), else the order status alone. */
    public static function displayStatus(Order $order): string
    {
        $timeline = self::timeline($order);

        return $timeline === [] ? OrderDisplayStatus::for($order->status->value) : $timeline[array_key_last($timeline)]['display_status'];
    }

    /** @return array<string, mixed>|null */
    public static function payment(Order $order): ?array
    {
        /** @var StartedPayment|null $p */
        $p = $order->getRelation('payment');

        return $p === null ? null : [
            'id' => $p->publicId,
            'method' => $p->method,
            'status' => $p->status->value,
            'amount' => $p->amount,
            'redirect_url' => $p->redirectUrl,
        ];
    }

    public static function paymentStatus(Order $order): ?string
    {
        /** @var StartedPayment|null $p */
        $p = $order->getRelation('payment');

        return $p?->status->value;
    }

    /** @return list<array<string, mixed>> compact lines for lists */
    public static function itemsCompact(Order $order): array
    {
        return $order->getRelation('items')->map(fn (OrderItem $i) => [
            'sku' => $i->sku,
            'name_en' => $i->name_en,
            'name_bn' => $i->name_bn,
            'variant_label_en' => $i->variant_label_en,
            'variant_label_bn' => $i->variant_label_bn,
            'thumbnail_url' => Media::thumbnailUrl($i->image_path),
            'quantity' => $i->quantity,
        ])->all();
    }

    /** @return list<array<string, mixed>> frozen lines with prices */
    public static function items(Order $order): array
    {
        /** @var ReturnWindow|null $window */
        $window = $order->relationLoaded('returnWindow') ? $order->getRelation('returnWindow') : null;

        return $order->getRelation('items')->map(fn (OrderItem $i) => [
            'id' => $i->id,
            'product_id' => $i->product_id,
            'variant_id' => $i->variant_id,
            'sku' => $i->sku,
            'name_en' => $i->name_en,
            'name_bn' => $i->name_bn,
            'variant_label_en' => $i->variant_label_en,
            'variant_label_bn' => $i->variant_label_bn,
            'image' => Media::url($i->image_path),
            'thumbnail_url' => Media::thumbnailUrl($i->image_path),
            'quantity' => $i->quantity,
            'unit_price' => $i->unit_price,
            'discount_amount' => $i->discount_amount,
            'tax_amount' => $i->tax_amount,
            'line_total' => $i->line_total,
            // RET-01: units that can still be returned now (0 when not delivered or the window has closed).
            'returnable_quantity' => $window?->returnable[$i->id] ?? 0,
        ])->all();
    }

    /** RET-01: delivery time + `return_window_days`; null while nothing is delivered. */
    public static function returnEligibleUntil(Order $order): ?string
    {
        /** @var ReturnWindow|null $window */
        $window = $order->relationLoaded('returnWindow') ? $order->getRelation('returnWindow') : null;

        return $window?->eligibleUntil?->toIso8601String();
    }

    /** @return list<array<string, mixed>> PAY-08 refunds of the order, oldest first */
    public static function refunds(Order $order): array
    {
        $refunds = $order->relationLoaded('refunds') ? $order->getRelation('refunds') : [];

        return array_map(fn (RefundView $r) => $r->toArray(), $refunds);
    }

    /** @return array<string, mixed> */
    public static function address(Order $order): array
    {
        /** @var OrderAddress $a */
        $a = $order->getRelation('address');

        return [
            'recipient_name' => $a->recipient_name,
            'phone' => $a->phone,
            'division' => ['id' => $a->division_id, 'name_en' => $a->division_name_en, 'name_bn' => $a->division_name_bn],
            'district' => ['id' => $a->district_id, 'name_en' => $a->district_name_en, 'name_bn' => $a->district_name_bn],
            'upazila' => ['id' => $a->upazila_id, 'name_en' => $a->upazila_name_en, 'name_bn' => $a->upazila_name_bn],
            'address_line' => $a->address_line,
            'landmark' => $a->landmark,
        ];
    }

    /** @return array<string, mixed> the money block, identical for customer and admin */
    public static function totals(Order $order): array
    {
        return [
            'subtotal' => $order->subtotal,
            'discount_total' => $order->discount_total,
            'delivery_charge' => $order->delivery_charge,
            'tax_total' => $order->tax_total,
            // Frozen at placement: true = the prices contained the VAT (invoice prints "VAT (included)"), false = added on top.
            'tax_inclusive' => $order->tax_inclusive,
            'vat_rate_bp' => $order->vat_rate_bp,
            'grand_total' => $order->grand_total,
        ];
    }

    /**
     * The shipments as the customer sees them: courier, consignment, tracking link, status and the status steps.
     * No staff note, no event messages, no actors.
     *
     * @return list<array<string, mixed>>
     */
    public static function shipments(Order $order): array
    {
        return array_map(fn (ShipmentView $s) => [
            'id' => $s->publicId,
            'courier_name' => $s->courierName,
            'consignment_id' => $s->consignmentId,
            'tracking_url' => $s->trackingUrl,
            'status' => $s->status->value,
            'cod_amount' => $s->codAmount,
            'events' => array_map(fn (ShipmentEventView $e) => ['status' => $e->status->value, 'occurred_at' => $e->occurredAt->toIso8601String()], $s->events),
            'booked_at' => $s->bookedAt->toIso8601String(),
            'picked_up_at' => $s->pickedUpAt?->toIso8601String(),
            'delivered_at' => $s->deliveredAt?->toIso8601String(),
            'returned_at' => $s->returnedAt?->toIso8601String(),
            'cancelled_at' => $s->cancelledAt?->toIso8601String(),
        ], self::shipmentViews($order));
    }

    /**
     * The shipments for staff: the customer fields plus the courier code, weight, internal note, items and the
     * events' messages.
     *
     * @return list<array<string, mixed>>
     */
    public static function adminShipments(Order $order): array
    {
        $views = self::shipmentViews($order);

        return array_map(fn (array $row, ShipmentView $s) => [
            ...$row,
            'courier' => $s->courierCode,
            'weight_grams' => $s->weightGrams,
            'note' => $s->note,
            'items' => $s->items,
            'events' => array_map(fn (ShipmentEventView $e) => [
                'status' => $e->status->value, 'message' => $e->message, 'courier_status_raw' => $e->courierStatusRaw,
                'occurred_at' => $e->occurredAt->toIso8601String(),
            ], $s->events),
        ], self::shipments($order), $views);
    }

    /** Before dispatch only: the order status allows it and no parcel has been handed to the courier. */
    public static function canCancel(Order $order): bool
    {
        if (! CancelOrder::isCancellable($order->status)) {
            return false;
        }

        foreach (self::shipmentViews($order) as $s) {
            if ($s->status->isDispatched()) {
                return false;
            }
        }

        return true;
    }

    /** @return list<ShipmentView> */
    private static function shipmentViews(Order $order): array
    {
        return $order->relationLoaded('shipments') ? $order->getRelation('shipments') : [];
    }
}
