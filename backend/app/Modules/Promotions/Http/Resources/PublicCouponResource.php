<?php

namespace App\Modules\Promotions\Http\Resources;

use App\Modules\Promotions\Models\Coupon;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** What the storefront offers page shows. No limits, no usage counts, no scope ids. @property Coupon $resource */
class PublicCouponResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        $c = $this->resource;

        return [
            'code' => $c->code,
            'name_en' => $c->name_en,
            'name_bn' => $c->name_bn,
            'description_en' => $c->description_en,
            'description_bn' => $c->description_bn,
            'type' => $c->type->value,
            'value' => $c->value,
            'value_bps' => $c->value_bps,
            'max_discount_amount' => $c->max_discount_amount,
            'min_order_amount' => $c->min_order_amount,
            'first_order_only' => $c->first_order_only,
            'restricted' => $c->scopes_count > 0,
            'starts_at' => $c->starts_at?->toIso8601String(),
            'ends_at' => $c->ends_at?->toIso8601String(),
        ];
    }
}
