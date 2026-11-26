<?php

namespace App\Modules\Catalog\Actions;

use App\Modules\Catalog\Models\Brand;
use App\Platform\Audit\Audit;
use App\Platform\Media\Media;
use Illuminate\Support\Facades\DB;

/**
 * One Action = one thing the system can do. Business rules live here,
 * not in the controller and not in the model.
 */
class CreateBrand
{
    /** @param  array<string, mixed>  $data  Already validated by StoreBrandRequest. */
    public function handle(array $data): Brand
    {
        return DB::transaction(function () use ($data) {
            $brand = Brand::create($data);
            Media::attach($brand->logo_path ?? []);

            Audit::record('brand.created', $brand, null, $brand->only($brand->getFillable()));

            return $brand->refresh();
        });
    }
}
