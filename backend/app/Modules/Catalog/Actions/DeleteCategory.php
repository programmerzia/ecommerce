<?php

namespace App\Modules\Catalog\Actions;

use App\Modules\Catalog\Models\Category;
use App\Modules\Catalog\Models\Product;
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

            // product_categories holds every category of a product, the primary one included.
            // Archived and draft products count; deleted (trashed) products do not.
            if (Product::whereHas('categories', fn ($q) => $q->whereKey($category->id))->exists()) {
                throw new ApiException('CATEGORY_HAS_PRODUCTS', __('Move the products to another category first'), 409);
            }

            $category->delete();   // soft delete: the row stays for history

            Audit::record('category.deleted', $category);
        });

        CategoryCatalog::forget();
    }
}
