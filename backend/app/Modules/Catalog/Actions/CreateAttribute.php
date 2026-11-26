<?php

namespace App\Modules\Catalog\Actions;

use App\Modules\Catalog\Models\Attribute;
use App\Platform\Audit\Audit;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\DB;

/** Creates a variant axis, optionally with its first values. */
class CreateAttribute
{
    /** @param  array<string, mixed>  $data  Already validated by StoreAttributeRequest. */
    public function handle(array $data): Attribute
    {
        return DB::transaction(function () use ($data) {
            $values = Arr::pull($data, 'values', []);

            $attribute = Attribute::create($data);
            foreach (array_values($values) as $i => $value) {
                $attribute->values()->create($value + ['sort_order' => $i]);
            }

            Audit::record('attribute.created', $attribute, null, $attribute->only($attribute->getFillable()) + ['values' => $values]);

            return $attribute->refresh()->load('values');
        });
    }
}
