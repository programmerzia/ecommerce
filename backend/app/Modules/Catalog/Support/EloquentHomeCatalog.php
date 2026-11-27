<?php

namespace App\Modules\Catalog\Support;

use App\Modules\Catalog\Contracts\HomeCatalog;
use App\Modules\Catalog\Enums\ProductStatus;
use App\Modules\Catalog\Models\Category;
use App\Modules\Catalog\Models\Product;
use App\Platform\Media\Media;
use Illuminate\Database\Eloquent\Builder;

class EloquentHomeCatalog implements HomeCatalog
{
    public function productIdsFor(string $source, int $limit, ?int $categoryId = null): array
    {
        $query = Product::query()
            ->where('products.status', ProductStatus::Active)
            ->whereNotNull('products.min_price');

        switch ($source) {
            case self::SOURCE_FEATURED:
                $query->where('products.is_featured', true)->orderByDesc('products.sold_count');
                break;
            case self::SOURCE_NEW:
                $query->orderByDesc('products.published_at');
                break;
            case self::SOURCE_BEST_SELLING:
                $query->orderByDesc('products.sold_count');
                break;
            case self::SOURCE_CATEGORY:
                $category = $categoryId === null ? null : Category::active()->whereKey($categoryId)->first(['id', 'path']);
                if ($category === null) {
                    return [];
                }
                $query->inCategoryTree($category)->orderByDesc('products.is_featured')->orderByDesc('products.sold_count');
                break;
            default:
                return [];
        }

        return $query->orderByDesc('products.id')->limit($limit)->pluck('products.id')->map(fn ($id) => (int) $id)->all();
    }

    public function categoryCards(array $ids): array
    {
        $ids = array_values(array_unique(array_map('intval', $ids)));
        if ($ids === []) {
            return [];
        }

        $categories = $this->visible(Category::active()->whereIn('id', $ids))->get()->keyBy('id');

        $cards = [];
        foreach ($ids as $id) {
            if (isset($categories[$id])) {
                $cards[] = $this->card($categories[$id]);
            }
        }

        return $cards;
    }

    public function topCategoryCards(int $limit): array
    {
        return $this->visible(Category::active()->whereNull('parent_id'))
            ->orderBy('sort_order')->orderBy('id')->limit($limit)->get()
            ->map(fn (Category $c) => $this->card($c))->all();
    }

    /** Hidden with an inactive ancestor: a top-level row has none; deeper rows are checked through `path`. */
    private function visible(Builder $query): Builder
    {
        return $query->select(['id', 'parent_id', 'slug', 'name_en', 'name_bn', 'image_path', 'path'])
            ->whereNotExists(fn ($sub) => $sub->selectRaw('1')->from('categories as anc')
                ->where('anc.is_active', false)
                ->whereRaw("categories.path like concat(anc.path, '/%')"));
    }

    /** @return array<string, mixed> */
    private function card(Category $category): array
    {
        return [
            'id' => $category->id,
            'slug' => $category->slug,
            'name_en' => $category->name_en,
            'name_bn' => $category->name_bn,
            'image_url' => Media::url($category->image_path),
        ];
    }
}
