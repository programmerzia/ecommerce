<?php

namespace App\Modules\Catalog\Actions;

use App\Modules\Catalog\Jobs\RefreshProductSearchText;
use App\Modules\Catalog\Models\Brand;
use App\Platform\Audit\Audit;
use App\Platform\Media\Media;
use Illuminate\Support\Facades\DB;

class UpdateBrand
{
    /** @param  array<string, mixed>  $data  Already validated by UpdateBrandRequest. */
    public function handle(Brand $brand, array $data): Brand
    {
        return DB::transaction(function () use ($brand, $data) {
            $before = $brand->only($brand->getFillable());

            $brand->update($data);
            Media::attach($brand->logo_path ?? []);

            if ($brand->wasChanged(['name_en', 'name_bn'])) {
                RefreshProductSearchText::forBrand($brand->id);   // runs after commit
            }

            Audit::record('brand.updated', $brand, $before, $brand->only($brand->getFillable()));

            return $brand;
        });
    }
}
