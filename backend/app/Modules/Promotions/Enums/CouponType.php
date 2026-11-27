<?php

namespace App\Modules\Promotions\Enums;

/** `coupons.type`. */
enum CouponType: string
{
    case Fixed = 'fixed';                  // `value` off the eligible lines
    case Percentage = 'percentage';        // `value_bps` of the eligible lines, at most `max_discount_amount`
    case FreeDelivery = 'free_delivery';   // waives the delivery charge; no item discount
}
