<?php

namespace App\Modules\Catalog\Actions;

use App\Modules\Catalog\Models\Attribute;
use App\Platform\Audit\Audit;
use Illuminate\Support\Facades\DB;

class UpdateAttribute
{
    /** @param  array<string, mixed>  $data  Already validated by UpdateAttributeRequest. */
    public function handle(Attribute $attribute, array $data): Attribute
    {
        return DB::transaction(function () use ($attribute, $data) {
            $before = $attribute->only($attribute->getFillable());
            $attribute->update($data);

            Audit::record('attribute.updated', $attribute, $before, $attribute->only($attribute->getFillable()));

            return $attribute->load('values');
        });
    }
}
