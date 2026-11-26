<?php

namespace App\Modules\Catalog\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** One value of an attribute: Red, XL, 256GB. */
class AttributeValue extends Model
{
    protected $fillable = ['value_en', 'value_bn', 'swatch_hex', 'sort_order'];

    protected function casts(): array
    {
        return ['sort_order' => 'integer'];
    }

    public function attribute(): BelongsTo
    {
        return $this->belongsTo(Attribute::class);
    }

    /** Used by at least one variant, live or removed (removed variants keep their values for history). */
    public function isInUse(): bool
    {
        return ProductVariant::withTrashed()
            ->whereHas('attributeValues', fn ($q) => $q->whereKey($this->id))
            ->exists();
    }
}
