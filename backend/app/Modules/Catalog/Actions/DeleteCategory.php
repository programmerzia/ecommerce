<?php

namespace App\Modules\Catalog\Actions;

use App\Modules\Catalog\Models\Category;
use App\Modules\Catalog\Queries\CategoryCatalog;
use App\Platform\Audit\Audit;
use App\Platform\Http\ApiException;
use Illuminate\Support\Facades\DB;

class DeleteCategory
{
    public function handle(Category $category): void
    {
        DB::transaction(function () use ($category) {
            if (Category::where('parent_id', $category->id)->exists()) {
                throw new ApiException('CATEGORY_HAS_CHILDREN', __('Move or delete the subcategories first'), 409);
            }

            // CAT-03 PLUG-IN POINT: once `products` and `product_categories` exist, refuse here:
            //   if (Product::where('category_id', $category->id)->exists()
            //       || DB::table('product_categories')->where('category_id', $category->id)->exists()) {
            //       throw new ApiException('CATEGORY_HAS_PRODUCTS', __('Move the products to another category first'), 409);
            //   }
            // (Catalog owns both tables, so this stays inside the module.)

            $category->delete();   // soft delete: the row stays for history

            Audit::record('category.deleted', $category);
        });

        CategoryCatalog::forget();
    }
}
