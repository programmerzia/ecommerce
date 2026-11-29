<?php

namespace App\Modules\Inventory\Http\Resources;

use App\Modules\Catalog\Contracts\VariantSnapshot;
use App\Platform\Media\Media;
use App\Platform\Settings\Settings;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** An `inventories` row whose `variant` relation holds the Catalog VariantSnapshot (null if the variant vanished). */
class InventoryRowResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        /** @var VariantSnapshot|null $v */
        $v = $this->getRelation('variant');
        $available = $this->on_hand - $this->reserved;
        $threshold = $this->low_stock_threshold ?? (int) Settings::get('low_stock_default_threshold');

        return [
            'variant_id' => $this->variant_id,
            'sku' => $v?->sku,
            'product_id' => $v?->productId,
            'product_name_en' => $v?->nameEn,
            'product_name_bn' => $v?->nameBn,
            'variant_label_en' => $v?->variantLabelEn,
            'variant_label_bn' => $v?->variantLabelBn,
            'thumbnail_url' => Media::thumbnailUrl($v?->imagePath),
            'on_hand' => $this->on_hand,
            'reserved' => $this->reserved,
            'available' => $available,
            'low_stock_threshold' => $this->low_stock_threshold,
            'effective_low_stock_threshold' => $threshold,
            'is_low_stock' => $available <= $threshold,
            'is_out_of_stock' => $available <= 0,
        ];
    }
}
