<?php

namespace App\Modules\Promotions\Models;

use Illuminate\Database\Eloquent\Model;

/** Restricts a coupon to products or categories (a category includes its descendants). */
class CouponScope extends Model
{
    public const PRODUCT = 'product';

    public const CATEGORY = 'category';

    public $timestamps = false;

    protected $fillable = ['coupon_id', 'scope_type', 'scope_id'];

    protected function casts(): array
    {
        return ['scope_id' => 'integer', 'coupon_id' => 'integer'];
    }
}
