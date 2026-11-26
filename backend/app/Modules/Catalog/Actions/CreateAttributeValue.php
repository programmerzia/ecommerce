<?php

namespace App\Modules\Catalog\Actions;

use App\Modules\Catalog\Models\Attribute;
use App\Modules\Catalog\Models\AttributeValue;
use App\Platform\Audit\Audit;
use Illuminate\Support\Facades\DB;

class CreateAttributeValue
{
    /** @param  array<string, mixed>  $data  Already validated by StoreAttributeValueRequest. */
    public function handle(Attribute $attribute, array $data): AttributeValue
    {
        return DB::transaction(function () use ($attribute, $data) {
            $value = $attribute->values()->create($data + [
                'sort_order' => (int) AttributeValue::where('attribute_id', $attribute->id)->max('sort_order') + 1,
            ]);

            Audit::record('attribute_value.created', $value, null, $value->only([...$value->getFillable(), 'attribute_id']));

            return $value->refresh();
        });
    }
}
