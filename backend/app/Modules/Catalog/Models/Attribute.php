<?php

namespace App\Modules\Catalog\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

/** A variant axis: Color, Size, Storage. */
class Attribute extends Model
{
    public const DISPLAY_TYPES = ['text', 'swatch'];

    protected $fillable = ['code', 'name_en', 'name_bn', 'display_type'];

    public function values(): HasMany
    {
        return $this->hasMany(AttributeValue::class)->orderBy('sort_order')->orderBy('id');
    }
}
