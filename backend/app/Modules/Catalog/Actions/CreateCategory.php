<?php

namespace App\Modules\Catalog\Actions;

use App\Modules\Catalog\Models\Category;
use App\Modules\Catalog\Queries\CategoryCatalog;
use App\Platform\Audit\Audit;
use App\Platform\Media\Media;
use Illuminate\Support\Facades\DB;

class CreateCategory
{
    public function __construct(private CategoryTreeWriter $tree) {}

    /** @param  array<string, mixed>  $data  Already validated by StoreCategoryRequest. */
    public function handle(array $data): Category
    {
        $category = DB::transaction(function () use ($data) {
            $category = Category::create($data);
            $this->tree->place($category);
            Media::attach(array_values(array_filter([$category->image_path, $category->banner_path])));

            Audit::record('category.created', $category, null, $category->only([...$category->getFillable(), 'depth', 'path']));

            return $category->refresh();
        });

        CategoryCatalog::forget();

        return $category;
    }
}
