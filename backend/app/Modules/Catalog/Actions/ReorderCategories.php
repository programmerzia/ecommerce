<?php

namespace App\Modules\Catalog\Actions;

use App\Modules\Catalog\Models\Category;
use App\Modules\Catalog\Queries\CategoryCatalog;
use App\Platform\Audit\Audit;
use Illuminate\Support\Facades\DB;

class ReorderCategories
{
    /** @param  list<array{id: int, sort_order: int}>  $items  Already validated by ReorderCategoriesRequest. */
    public function handle(array $items): void
    {
        DB::transaction(function () use ($items) {
            $before = Category::whereIn('id', array_column($items, 'id'))->pluck('sort_order', 'id')->all();

            foreach ($items as $item) {
                Category::whereKey($item['id'])->update(['sort_order' => $item['sort_order']]);
            }

            Audit::record('category.reordered', null, $before, array_column($items, 'sort_order', 'id'));
        });

        CategoryCatalog::forget();
    }
}
