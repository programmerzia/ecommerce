<?php

namespace App\Modules\Promotions\Models;

use App\Modules\Promotions\Enums\CouponStatus;
use App\Modules\Promotions\Enums\CouponType;
use App\Platform\Money\MoneyCast;
use Carbon\CarbonInterface;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * A coupon. `used_count` is never assigned: only CouponRedemptionService changes it, with a conditional UPDATE.
 * No scope rows = the whole cart is eligible.
 */
class Coupon extends Model
{
    protected $fillable = [
        'code', 'name_en', 'name_bn', 'description_en', 'description_bn', 'type', 'value', 'value_bps',
        'max_discount_amount', 'min_order_amount', 'usage_limit', 'usage_limit_per_customer',
        'first_order_only', 'is_public', 'is_active', 'starts_at', 'ends_at',
    ];

    protected function casts(): array
    {
        return [
            'type' => CouponType::class,
            'value' => MoneyCast::class,
            'max_discount_amount' => MoneyCast::class,
            'min_order_amount' => MoneyCast::class,
            'value_bps' => 'integer',
            'usage_limit' => 'integer',
            'usage_limit_per_customer' => 'integer',
            'used_count' => 'integer',
            'first_order_only' => 'boolean',
            'is_public' => 'boolean',
            'is_active' => 'boolean',
            'starts_at' => 'datetime',
            'ends_at' => 'datetime',
        ];
    }

    public function scopes(): HasMany
    {
        return $this->hasMany(CouponScope::class);
    }

    public function redemptions(): HasMany
    {
        return $this->hasMany(CouponRedemption::class);
    }

    /** Adds `redeemed_count` and `redeemed_discount` (the redemptions not given back yet) as attributes. */
    public function scopeWithUsageStats(Builder $query): Builder
    {
        $live = fn ($q) => $q->whereNull('released_at');

        return $query->withCount(['redemptions as redeemed_count' => $live])->withSum(['redemptions as redeemed_discount' => $live], 'discount_amount');
    }

    /** Switched on, inside the window and with uses left at `$now`: what a customer could apply. */
    public function scopeUsableAt(Builder $query, CarbonInterface $now): Builder
    {
        return $query->where('is_active', true)
            ->where(fn ($q) => $q->whereNull('starts_at')->orWhere('starts_at', '<=', $now))
            ->where(fn ($q) => $q->whereNull('ends_at')->orWhere('ends_at', '>', $now))
            ->where(fn ($q) => $q->whereNull('usage_limit')->orWhereColumn('used_count', '<', 'usage_limit'));
    }

    public function scopeWithStatus(Builder $query, CouponStatus $status, CarbonInterface $now): Builder
    {
        return match ($status) {
            CouponStatus::Inactive => $query->where('is_active', false),
            CouponStatus::Active => $query->usableAt($now),
            CouponStatus::Scheduled => $query->where('is_active', true)->where('starts_at', '>', $now),
            CouponStatus::Expired => $query->where('is_active', true)->where('ends_at', '<=', $now),
            CouponStatus::Exhausted => $query->where('is_active', true)->whereNotNull('usage_limit')->whereColumn('used_count', '>=', 'usage_limit')
                ->where(fn ($q) => $q->whereNull('ends_at')->orWhere('ends_at', '>', $now)),
        };
    }

    public function statusAt(CarbonInterface $now): CouponStatus
    {
        return match (true) {
            ! $this->is_active => CouponStatus::Inactive,
            $this->ends_at !== null && $this->ends_at->lessThanOrEqualTo($now) => CouponStatus::Expired,
            $this->usage_limit !== null && $this->used_count >= $this->usage_limit => CouponStatus::Exhausted,
            $this->starts_at !== null && $this->starts_at->greaterThan($now) => CouponStatus::Scheduled,
            default => CouponStatus::Active,
        };
    }
}
