<?php

namespace App\Modules\Catalog\Queries;

use App\Modules\Catalog\Http\Resources\CategoryResource;
use App\Modules\Catalog\Models\Category;
use App\Platform\Media\Media;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Support\Facades\Cache;

/**
 * Public, hot reads of the category tree. Owns the cache key (ARCHITECTURE §9):
 * every category write calls forget(), nothing else touches the key.
 */
final class CategoryCatalog
{
    public const TREE_KEY = 'catalog:categories:tree';

    private const TTL_SECONDS = 86400;

    /**
     * The active tree as nested arrays, children sorted by sort_order then id.
     * A category under an inactive parent is hidden with it.
     *
     * @return list<array<string, mixed>>
     */
    public static function tree(): array
    {
        return Cache::remember(self::TREE_KEY, self::TTL_SECONDS, function () {
            $byParent = Category::active()
                ->select(['id', 'parent_id', 'slug', 'name_en', 'name_bn', 'image_path', 'sort_order'])
                ->orderBy('sort_order')->orderBy('id')
                ->get()
                ->groupBy(fn (Category $c) => $c->parent_id ?? 0);

            $build = function (int $parentId) use (&$build, $byParent): array {
                return ($byParent[$parentId] ?? collect())->map(fn (Category $c) => [
                    'id' => $c->id,
                    'slug' => $c->slug,
                    'name_en' => $c->name_en,
                    'name_bn' => $c->name_bn,
                    'image_url' => Media::url($c->image_path),
                    'sort_order' => $c->sort_order,
                    'children' => $build($c->id),
                ])->values()->all();
            };

            return $build(0);
        });
    }

    /**
     * One active category with its ancestors (root first) and active children.
     * Hidden (404) when the category or any ancestor is inactive.
     *
     * @return array<string, mixed>
     */
    public static function detail(string $slug): array
    {
        $category = Category::active()->where('slug', $slug)->firstOrFail();

        $ancestorIds = array_map('intval', array_slice(explode('/', $category->path), 0, -1));
        $ancestors = $ancestorIds === []
            ? collect()
            : Category::whereIn('id', $ancestorIds)->select(['id', 'slug', 'name_en', 'name_bn', 'is_active', 'depth'])->orderBy('depth')->get();

        if ($ancestors->contains(fn (Category $a) => ! $a->is_active)) {
            throw (new ModelNotFoundException)->setModel(Category::class);
        }

        $children = Category::active()->where('parent_id', $category->id)
            ->select(['id', 'slug', 'name_en', 'name_bn', 'image_path', 'sort_order'])
            ->orderBy('sort_order')->orderBy('id')->get();

        return CategoryResource::make($category)->resolve() + [
            'breadcrumb' => $ancestors->map(fn (Category $a) => $a->only(['id', 'slug', 'name_en', 'name_bn']))->values()->all(),
            'children' => $children->map(fn (Category $c) => [
                'id' => $c->id,
                'slug' => $c->slug,
                'name_en' => $c->name_en,
                'name_bn' => $c->name_bn,
                'image_url' => Media::url($c->image_path),
                'sort_order' => $c->sort_order,
            ])->all(),
        ];
    }

    public static function forget(): void
    {
        Cache::forget(self::TREE_KEY);
    }
}
