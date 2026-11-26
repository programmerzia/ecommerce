<?php

namespace App\Modules\Catalog\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class AttributeValueResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'attribute_id' => $this->attribute_id,
            'value_en' => $this->value_en,
            'value_bn' => $this->value_bn,
            'swatch_hex' => $this->swatch_hex,
            'sort_order' => $this->sort_order,
        ];
    }
}
