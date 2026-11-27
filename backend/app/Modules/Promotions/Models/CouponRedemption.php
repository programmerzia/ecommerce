<?php

namespace App\Modules\Promotions\Models;

use App\Platform\Money\MoneyCast;
use Illuminate\Database\Eloquent\Model;

/** One per order that used a coupon (`order_id` unique). `released_at` is set once, when the order is cancelled. */
class CouponRedemption extends Model
{
    protected $fillable = ['coupon_id', 'order_id', 'customer_id', 'phone', 'discount_amount', 'delivery_discount', 'released_at'];

    protected function casts(): array
    {
        return [
            'discount_amount' => MoneyCast::class,
            'delivery_discount' => MoneyCast::class,
            'released_at' => 'datetime',
        ];
    }
}
