<?php

namespace App\Modules\Catalog\Actions;

use App\Modules\Catalog\Models\Attribute;
use App\Modules\Catalog\Models\ProductVariant;
use App\Platform\Audit\Audit;
use App\Platform\Http\ApiException;
use Illuminate\Support\Facades\DB;

/** Deletes an attribute and its values, refused while any variant (removed ones included) uses one of them. */
class DeleteAttribute
{
    public function handle(Attribute $attribute): void
    {
        DB::transaction(function () use ($attribute) {
            $inUse = ProductVariant::withTrashed()
                ->whereHas('attributeValues', fn ($q) => $q->where('attribute_values.attribute_id', $attribute->id))
                ->exists();

            if ($inUse) {
                throw new ApiException('ATTRIBUTE_IN_USE', __('Variants still use this attribute'), 409);
            }

            $attribute->delete();   // its values go with it (cascade)

            Audit::record('attribute.deleted', $attribute, $attribute->only($attribute->getFillable()));
        });
    }
}
