<?php

namespace App\Modules\Promotions\Actions;

use App\Modules\Promotions\Enums\CouponType;
use App\Modules\Promotions\Models\Coupon;
use App\Modules\Promotions\Models\CouponScope;
use App\Platform\Money\Money;

/** Shared by CreateCoupon and UpdateCoupon: turns validated input into columns and writes the scope rows. */
final class CouponWriter
{
    /**
     * @param  array<string, mixed>  $data  validated input (money in poisha)
     * @return array<string, mixed> column values
     */
    public static function columns(array $data): array
    {
        $out = array_intersect_key($data, array_flip([
            'code', 'name_en', 'name_bn', 'description_en', 'description_bn', 'type', 'value_bps',
            'usage_limit', 'usage_limit_per_customer', 'first_order_only', 'is_public', 'is_active', 'starts_at', 'ends_at',
        ]));
        foreach (['value', 'max_discount_amount', 'min_order_amount'] as $money) {
            if (array_key_exists($money, $data)) {
                $out[$money] = $data[$money] === null ? null : Money::fromPoisha((int) $data[$money]);
            }
        }

        return $out;
    }

    /** Clears the fields the coupon's type does not use (after a type change). */
    public static function normalise(Coupon $coupon): void
    {
        if ($coupon->type !== CouponType::Fixed) {
            $coupon->value = null;
        }
        if ($coupon->type !== CouponType::Percentage) {
            $coupon->value_bps = null;
            $coupon->max_discount_amount = null;
        }
        $coupon->min_order_amount ??= Money::zero();
    }

    /**
     * Replaces the scope rows given in the input (`product_ids`, `category_ids`); a key not sent is left as it is.
     *
     * @param  array<string, mixed>  $data
     */
    public static function syncScopes(Coupon $coupon, array $data): void
    {
        foreach (['product_ids' => CouponScope::PRODUCT, 'category_ids' => CouponScope::CATEGORY] as $key => $type) {
            if (! array_key_exists($key, $data)) {
                continue;
            }
            CouponScope::query()->where('coupon_id', $coupon->id)->where('scope_type', $type)->delete();
            $rows = array_map(fn ($id) => ['coupon_id' => $coupon->id, 'scope_type' => $type, 'scope_id' => (int) $id], array_values(array_unique((array) $data[$key])));
            if ($rows !== []) {
                CouponScope::query()->insert($rows);
            }
        }
    }

    /** @return array<string, mixed> what the audit row records */
    public static function snapshot(Coupon $coupon): array
    {
        $scopes = CouponScope::query()->where('coupon_id', $coupon->id)->orderBy('id')->get(['scope_type', 'scope_id']);

        return [
            ...$coupon->only(['code', 'name_en', 'name_bn', 'type', 'value_bps', 'usage_limit', 'usage_limit_per_customer', 'first_order_only', 'is_public', 'is_active']),
            'value' => $coupon->value?->poisha,
            'max_discount_amount' => $coupon->max_discount_amount?->poisha,
            'min_order_amount' => $coupon->min_order_amount?->poisha,
            'starts_at' => $coupon->starts_at?->toIso8601String(),
            'ends_at' => $coupon->ends_at?->toIso8601String(),
            'product_ids' => $scopes->where('scope_type', CouponScope::PRODUCT)->pluck('scope_id')->values()->all(),
            'category_ids' => $scopes->where('scope_type', CouponScope::CATEGORY)->pluck('scope_id')->values()->all(),
        ];
    }
}
