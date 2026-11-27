<?php

namespace App\Modules\Orders\Models;

use App\Modules\Orders\Contracts\OrderStatus;
use App\Platform\Money\MoneyCast;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** The risk decision of one COD order (ORD-07). Written by CheckOrderRisk, cleared by ClearOrderReview. */
class OrderRiskCheck extends Model
{
    public const CLEAR = 'clear';

    public const REVIEW = 'review';

    protected $fillable = ['order_id', 'decision', 'reasons', 'order_total', 'review_threshold', 'reviewed_by', 'reviewed_at', 'review_note'];

    protected function casts(): array
    {
        return [
            'reasons' => 'array',
            'order_total' => MoneyCast::class,
            'review_threshold' => MoneyCast::class,
            'reviewed_at' => 'datetime',
        ];
    }

    public function order(): BelongsTo
    {
        return $this->belongsTo(Order::class);
    }

    /** Flagged for review, not cleared yet, and the order is still open (not cancelled or completed). */
    public function scopeNeedingReview(Builder $query): Builder
    {
        return $query->where('decision', self::REVIEW)->whereNull('reviewed_at')
            ->whereIn('order_id', fn ($sub) => $sub->select('id')->from('orders')
                ->whereNotIn('status', [OrderStatus::Cancelled->value, OrderStatus::Completed->value]));
    }
}
