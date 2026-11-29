<?php

namespace App\Modules\Promotions\Http\Resources;

use App\Modules\Promotions\Models\Coupon;
use App\Modules\Promotions\Models\CouponRedemption;
use App\Modules\Promotions\Models\CouponScope;
use App\Platform\Money\Money;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @property Coupon $resource  (with `scopes` loaded) */
class AdminCouponResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        $c = $this->resource;
        $stats = $this->usage($c);
        $ids = fn (string $type) => $c->scopes->where('scope_type', $type)->pluck('scope_id')->map(fn ($id) => (int) $id)->sort()->values()->all();

        return [
            'id' => $c->id,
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
            'usage_limit' => $c->usage_limit,
            'usage_limit_per_customer' => $c->usage_limit_per_customer,
            'used_count' => $c->used_count,
            'redeemed_count' => $stats['count'],
            'total_discount' => $stats['discount'],
            'first_order_only' => $c->first_order_only,
            'is_public' => $c->is_public,
            'is_active' => $c->is_active,
            'status' => $c->statusAt(now())->value,
            'starts_at' => $c->starts_at?->toIso8601String(),
            'ends_at' => $c->ends_at?->toIso8601String(),
            'product_ids' => $ids(CouponScope::PRODUCT),
            'category_ids' => $ids(CouponScope::CATEGORY),
            'created_at' => $c->created_at?->toIso8601String(),
            'updated_at' => $c->updated_at?->toIso8601String(),
        ];
    }

    /**
     * Orders that hold a use of this coupon (cancelled ones gave theirs back) and the item discount they got.
     * Lists load both with `withUsageStats()`; a single coupon asks here.
     *
     * @return array{count: int, discount: Money}
     */
    private function usage(Coupon $c): array
    {
        $attributes = $c->getAttributes();
        if (! array_key_exists('redeemed_count', $attributes)) {
            $live = CouponRedemption::query()->where('coupon_id', $c->id)->whereNull('released_at');

            return ['count' => (int) $live->count(), 'discount' => Money::fromDecimal((string) ($live->sum('discount_amount') ?: '0'))];
        }

        return ['count' => (int) $attributes['redeemed_count'], 'discount' => Money::fromDecimal((string) ($attributes['redeemed_discount'] ?? '0'))];
    }
}
