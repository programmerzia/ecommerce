<?php

namespace App\Modules\Catalog\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;

class Brand extends Model
{
    use SoftDeletes;

    /** Every column a request is allowed to set. Add new columns here and in the two FormRequests. */
    protected $fillable = ['slug', 'name_en', 'name_bn', 'logo_path', 'is_active'];

    protected function casts(): array
    {
        return [
            'is_active' => 'boolean',
            // Money column: 'price' => \App\Platform\Money\MoneyCast::class,
        ];
    }

    /** Brand::active()->get() : only rows customers may see. */
    public function scopeActive(Builder $query): Builder
    {
        return $query->where('is_active', true);
    }
}
