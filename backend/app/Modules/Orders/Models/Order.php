<?php

namespace App\Modules\Orders\Models;

use App\Modules\Orders\Contracts\OrderStatus;
use App\Platform\Money\MoneyCast;
use App\Platform\Support\HasPublicId;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

/**
 * A customer's purchase. `status` changes only through OrderLifecycle (TransitionOrder); never assign it.
 * Exposed by `public_id`.
 */
class Order extends Model
{
    use HasPublicId;

    protected $fillable = [
        'public_id', 'order_number', 'idempotency_key_hash', 'customer_id', 'customer_name', 'customer_phone', 'customer_email', 'status',
        'payment_method', 'subtotal', 'discount_total', 'delivery_charge', 'tax_total', 'grand_total', 'tax_inclusive', 'vat_rate_bp', 'coupon_code',
        'delivery_zone_code', 'channel', 'customer_note', 'placed_at', 'confirmed_at', 'cancelled_at', 'cancel_reason',
    ];

    protected function casts(): array
    {
        return [
            'status' => OrderStatus::class,
            'subtotal' => MoneyCast::class,
            'discount_total' => MoneyCast::class,
            'delivery_charge' => MoneyCast::class,
            'tax_total' => MoneyCast::class,
            'grand_total' => MoneyCast::class,
            'tax_inclusive' => 'boolean',
            'vat_rate_bp' => 'integer',
            'placed_at' => 'datetime',
            'confirmed_at' => 'datetime',
            'cancelled_at' => 'datetime',
        ];
    }

    public function items(): HasMany
    {
        return $this->hasMany(OrderItem::class);
    }

    public function vendorOrders(): HasMany
    {
        return $this->hasMany(VendorOrder::class);
    }

    public function address(): HasOne
    {
        return $this->hasOne(OrderAddress::class);
    }

    public function risk(): HasOne
    {
        return $this->hasOne(OrderRiskCheck::class);
    }

    /** Flagged for manual review, not cleared, and still open (not cancelled or completed). Load `risk` first. */
    public function needsReview(): bool
    {
        $risk = $this->getRelation('risk');

        return $risk !== null && $risk->decision === OrderRiskCheck::REVIEW && $risk->reviewed_at === null
            && ! in_array($this->status, [OrderStatus::Cancelled, OrderStatus::Completed], true);
    }

    public function history(): HasMany
    {
        return $this->hasMany(OrderStatusHistory::class)->orderBy('id');
    }

    public function notes(): HasMany
    {
        return $this->hasMany(OrderNote::class)->orderBy('id');
    }
}
