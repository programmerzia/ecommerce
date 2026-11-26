<?php

namespace App\Modules\Catalog\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;

/**
 * A node of the category tree. `path` (ids from the root, e.g. "1/14/52") and `depth`
 * are maintained only by the Create/Update actions: never set them from a request.
 */
class Category extends Model
{
    use SoftDeletes;

    /** Columns a request may set. `path` and `depth` are deliberately absent. */
    protected $fillable = [
        'parent_id', 'slug', 'name_en', 'name_bn', 'image_path', 'banner_path',
        'sort_order', 'is_active', 'meta_title', 'meta_description',
    ];

    protected function casts(): array
    {
        return [
            'is_active' => 'boolean',
            'sort_order' => 'integer',
            'depth' => 'integer',
        ];
    }

    public function scopeActive(Builder $query): Builder
    {
        return $query->where('is_active', true);
    }
}
