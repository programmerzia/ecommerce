<?php

namespace App\Modules\Inventory\Http\Resources;

use App\Modules\Catalog\Contracts\VariantSnapshot;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** A ledger row with the variant it belongs to (the `variant` relation holds a VariantSnapshot or null). */
class AdminStockMovementResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        /** @var VariantSnapshot|null $v */
        $v = $this->getRelation('variant');

        return [
            'id' => $this->id,
            'variant_id' => $this->variant_id,
            'sku' => $v?->sku,
            'product_name_en' => $v?->nameEn,
            'product_name_bn' => $v?->nameBn,
            'variant_label_en' => $v?->variantLabelEn,
            'variant_label_bn' => $v?->variantLabelBn,
            'type' => $this->type->value,
            'on_hand_delta' => $this->on_hand_delta,
            'reserved_delta' => $this->reserved_delta,
            'on_hand_after' => $this->on_hand_after,
            'reserved_after' => $this->reserved_after,
            'reference_type' => $this->reference_type,
            'reference_id' => $this->reference_id,
            'staff_id' => $this->staff_id,
            'staff_name' => $this->getAttribute('staff_name'),
            'note' => $this->note,
            'created_at' => $this->created_at?->toIso8601String(),
        ];
    }
}
