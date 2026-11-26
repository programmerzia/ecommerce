<?php

namespace App\Modules\Catalog\Actions;

use App\Modules\Catalog\Models\Category;
use App\Platform\Http\ApiException;
use Illuminate\Support\Facades\DB;

/**
 * Keeps `parent_id`, `path` and `depth` consistent. Used by CreateCategory and UpdateCategory;
 * call it only inside a DB transaction.
 */
class CategoryTreeWriter
{
    /** Place a freshly created row (path still empty) under its parent. */
    public function place(Category $category): void
    {
        $parent = $this->lockParent($category->parent_id);

        $category->forceFill([
            'depth' => $parent ? $parent->depth + 1 : 0,
            'path' => ($parent ? $parent->path.'/' : '').$category->id,
        ])->save();
    }

    /** Move a row (and every descendant) under a new parent, or to the top level with null. */
    public function move(Category $category, ?int $newParentId): void
    {
        $parent = $this->lockParent($newParentId);

        // The parent's path is "<node path>/..." exactly when the parent is the node or one of its descendants.
        if ($parent && str_starts_with($parent->path.'/', $category->path.'/')) {
            throw new ApiException('CATEGORY_INVALID_PARENT', __('A category cannot be moved under itself or one of its own subcategories'), 422);
        }

        $oldPath = $category->path;
        $newPath = ($parent ? $parent->path.'/' : '').$category->id;
        $newDepth = $parent ? $parent->depth + 1 : 0;
        $depthChange = $newDepth - $category->depth;

        $category->forceFill(['parent_id' => $newParentId, 'path' => $newPath, 'depth' => $newDepth])->save();

        // Descendants keep their relative position: swap the old prefix for the new one. Trashed rows included.
        DB::update(
            'update categories set path = concat(?, substring(path, ?)), depth = depth + ? where path like ?',
            [$newPath, strlen($oldPath) + 1, $depthChange, $oldPath.'/%'],
        );
    }

    private function lockParent(?int $parentId): ?Category
    {
        return $parentId === null ? null : Category::query()->lockForUpdate()->findOrFail($parentId);
    }
}
