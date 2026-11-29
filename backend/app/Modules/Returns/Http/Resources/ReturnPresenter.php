<?php

namespace App\Modules\Returns\Http\Resources;

use App\Modules\Returns\Models\OrderReturn;
use App\Modules\Returns\Models\ReturnImage;
use App\Modules\Returns\Models\ReturnItem;
use App\Modules\Returns\Support\ReturnReason;
use App\Platform\Media\Media;

/** The JSON fragments the customer and admin return resources share. */
final class ReturnPresenter
{
    /** @return array<string, mixed> */
    public static function base(OrderReturn $r): array
    {
        return [
            'id' => $r->public_id,
            'return_number' => $r->return_number,
            'status' => $r->status->value,
            'order' => ['id' => $r->order_public_id, 'order_number' => $r->order_number],
            'items' => $r->getRelation('items')->map(fn (ReturnItem $i) => [
                'id' => $i->id,
                'order_item_id' => $i->order_item_id,
                'sku' => $i->sku,
                'name_en' => $i->name_en,
                'name_bn' => $i->name_bn,
                'variant_label_en' => $i->variant_label_en,
                'variant_label_bn' => $i->variant_label_bn,
                'quantity' => $i->quantity,
                'reason_code' => $i->reason_code,
                'reason_en' => ReturnReason::from($i->reason_code)->labelEn(),
                'reason_bn' => ReturnReason::from($i->reason_code)->labelBn(),
                'note' => $i->note,
                'received_quantity' => $i->receivedQuantity(),
                'resellable_quantity' => $i->resellable_quantity,
                'damaged_quantity' => $i->damaged_quantity,
                'refund_amount' => $i->refund_amount,
            ])->values()->all(),
            'images' => $r->getRelation('images')->map(fn (ReturnImage $img) => [
                'path' => $img->path, 'url' => Media::url($img->path), 'thumbnail_url' => Media::thumbnailUrl($img->path),
            ])->values()->all(),
            'refund_preference' => [
                'method' => $r->refund_method,
                'account_number' => $r->refund_account_number,
                'account_name' => $r->refund_account_name,
                'bank_name' => $r->refund_bank_name,
            ],
            'items_refund_total' => $r->items_refund_total,
            'delivery_refund' => $r->delivery_refund,
            'refund_total' => $r->refund_total,
            'review_note' => $r->review_note,
            'created_at' => $r->created_at->toIso8601String(),
            'reviewed_at' => $r->reviewed_at?->toIso8601String(),
            'received_at' => $r->received_at?->toIso8601String(),
            'refunded_at' => $r->refunded_at?->toIso8601String(),
            'cancelled_at' => $r->cancelled_at?->toIso8601String(),
        ];
    }
}
