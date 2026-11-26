<?php

namespace App\Modules\Catalog\Actions;

use App\Modules\Catalog\Models\Brand;
use App\Modules\Catalog\Models\Product;
use App\Platform\Audit\Audit;
use App\Platform\Http\ApiException;
use Illuminate\Support\Facades\DB;

class DeleteBrand
{
    public function handle(Brand $brand): void
    {
        DB::transaction(function () use ($brand) {
            // Archived and draft products count; deleted (trashed) products do not.
            if (Product::where('brand_id', $brand->id)->exists()) {
                throw new ApiException('BRAND_HAS_PRODUCTS', __('Move the products to another brand first'), 409);
            }

            $brand->delete();   // soft delete: the row stays for history

            Audit::record('brand.deleted', $brand);
        });
    }
}
