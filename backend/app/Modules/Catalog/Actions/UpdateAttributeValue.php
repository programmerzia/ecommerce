<?php

namespace App\Modules\Catalog\Actions;

use App\Modules\Catalog\Models\AttributeValue;
use App\Platform\Audit\Audit;
use Illuminate\Support\Facades\DB;

/** Renaming a value changes it on every variant that uses it; past orders keep their snapshot label. */
class UpdateAttributeValue
{
    /** @param  array<string, mixed>  $data  Already validated by UpdateAttributeValueRequest. */
    public function handle(AttributeValue $value, array $data): AttributeValue
    {
        return DB::transaction(function () use ($value, $data) {
            $before = $value->only($value->getFillable());
            $value->update($data);

            Audit::record('attribute_value.updated', $value, $before, $value->only($value->getFillable()));

            return $value;
        });
    }
}
