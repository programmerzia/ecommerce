<?php

namespace App\Modules\Catalog\Actions;

use App\Modules\Catalog\Jobs\RefreshProductSearchText;
use App\Modules\Catalog\Models\Category;
use App\Modules\Catalog\Queries\CategoryCatalog;
use App\Platform\Audit\Audit;
use App\Platform\Media\Media;
use Illuminate\Support\Facades\DB;

class UpdateCategory
{
    public function __construct(private CategoryTreeWriter $tree) {}

    /** @param  array<string, mixed>  $data  Already validated by UpdateCategoryRequest. */
    public function handle(Category $category, array $data): Category
    {
        $category = DB::transaction(function () use ($category, $data) {
            $category = Category::query()->lockForUpdate()->findOrFail($category->id);   // current path and depth
            $columns = [...$category->getFillable(), 'depth', 'path'];
            $before = $category->only($columns);

            $moving = array_key_exists('parent_id', $data) && $data['parent_id'] !== $category->parent_id;
            $newParentId = $data['parent_id'] ?? null;
            unset($data['parent_id']);

            $category->update($data);
            if ($moving) {
                $this->tree->move($category, $newParentId);
            }
            Media::attach(array_values(array_filter([$category->image_path, $category->banner_path])));

            if ($category->wasChanged(['name_en', 'name_bn'])) {
                RefreshProductSearchText::forCategory($category->id);   // runs after commit
            }

            Audit::record('category.updated', $category, $before, $category->only($columns));

            return $category;
        });

        CategoryCatalog::forget();

        return $category;
    }
}
