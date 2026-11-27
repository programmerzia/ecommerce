<?php

namespace App\Modules\Promotions\Enums;

/** Derived, never stored: what a coupon is at a moment, for the admin list and its `status` filter. */
enum CouponStatus: string
{
    case Active = 'active';          // switched on, inside its window, uses left
    case Inactive = 'inactive';      // switched off by staff
    case Scheduled = 'scheduled';    // switched on, starts_at in the future
    case Expired = 'expired';        // ends_at passed
    case Exhausted = 'exhausted';    // used_count reached usage_limit
}
