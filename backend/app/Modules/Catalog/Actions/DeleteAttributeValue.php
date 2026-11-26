<?php

namespace App\Modules\Catalog\Actions;

use App\Modules\Catalog\Models\AttributeValue;
use App\Platform\Audit\Audit;
use App\Platform\Http\ApiException;
use Illuminate\Support\Facades\DB;

/** Refused while any variant (removed ones included) uses the value. */
class DeleteAttributeValue
{
    public function handle(AttributeValue $value): void
    {
        DB::transaction(function () use ($value) {
            if ($value->isInUse()) {
                throw new ApiException('ATTRIBUTE_IN_USE', __('Variants still use this value'), 409);
            }

            $value->delete();

            Audit::record('attribute_value.deleted', $value, $value->only([...$value->getFillable(), 'attribute_id']));
        });
    }
}
