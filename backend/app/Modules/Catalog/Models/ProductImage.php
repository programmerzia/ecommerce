<?php

namespace App\Modules\Catalog\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** One gallery image. The image with the lowest sort_order is the primary one. */
class ProductImage extends Model
{
    protected $fillable = ['variant_id', 'path', 'alt_en', 'alt_bn', 'sort_order'];

    protected function casts(): array
    {
        return ['sort_order' => 'integer', 'variant_id' => 'integer'];
    }

    public function product(): BelongsTo
    {
        return $this->belongsTo(Product::class);
    }
}
