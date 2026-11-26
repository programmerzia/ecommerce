<?php

namespace App\Modules\Catalog\Http\Resources;

use App\Modules\Catalog\Models\AttributeValue;
use App\Modules\Catalog\Models\ProductVariant;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** Admin shape of a variant. Contains purchase_cost: never use it on a public endpoint. */
class AdminProductVariantResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'sku' => $this->sku,
            'regular_price' => $this->regular_price,
            'selling_price' => $this->selling_price,
            'purchase_cost' => $this->purchase_cost,
            'discount_percent' => ProductVariant::discountPercent($this->regular_price, $this->selling_price),
            'weight_grams' => $this->weight_grams,
            'is_default' => $this->is_default,
            'is_active' => $this->is_active,
            'sort_order' => $this->sort_order,
            'attributes' => $this->whenLoaded('attributeValues', fn () => $this->attributeValues->map(fn (AttributeValue $v) => [
                'attribute_id' => $v->attribute_id,
                'code' => $v->attribute->code,
                'name_en' => $v->attribute->name_en,
                'name_bn' => $v->attribute->name_bn,
                'display_type' => $v->attribute->display_type,
                'value_id' => $v->id,
                'value_en' => $v->value_en,
                'value_bn' => $v->value_bn,
                'swatch_hex' => $v->swatch_hex,
            ])->all()),
        ];
    }
}
