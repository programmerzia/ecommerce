<?php

namespace App\Modules\Catalog\Actions;

use App\Modules\Catalog\Models\Brand;
use App\Platform\Audit\Audit;
use Illuminate\Support\Facades\DB;

class DeleteBrand
{
    public function handle(Brand $brand): void
    {
        DB::transaction(function () use ($brand) {
            // If other records depend on this one, refuse here:
            //   throw new ApiException('BRAND_IN_USE', __('This brand is still in use'), 409);

            $brand->delete();   // soft delete: the row stays for history

            Audit::record('brand.deleted', $brand);
        });
    }
}
