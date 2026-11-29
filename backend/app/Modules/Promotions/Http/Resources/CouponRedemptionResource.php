<?php

namespace App\Modules\Promotions\Http\Resources;

use App\Modules\Orders\Contracts\OrderReference;
use App\Modules\Promotions\Models\CouponRedemption;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * One use of a coupon. The controller sets `order_reference` (an OrderReference or null) on the model.
 *
 * @property CouponRedemption $resource
 */
class CouponRedemptionResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        $r = $this->resource;
        /** @var OrderReference|null $o */
        $o = $r->getAttribute('order_reference');

        return [
            'id' => $r->id,
            'order_id' => $o?->publicId,
            'order_number' => $o?->orderNumber,
            'customer_phone' => $r->phone,
            'discount_amount' => $r->discount_amount,
            'delivery_discount' => $r->delivery_discount,
            'state' => $r->released_at === null ? 'active' : 'released',
            'redeemed_at' => $r->created_at?->toIso8601String(),
            'released_at' => $r->released_at?->toIso8601String(),
        ];
    }
}
