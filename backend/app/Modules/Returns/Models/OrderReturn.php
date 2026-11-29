<?php

namespace App\Modules\Returns\Models;

use App\Modules\Returns\Contracts\ReturnStatus;
use App\Platform\Money\MoneyCast;
use App\Platform\Support\HasPublicId;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * A return request (table `returns`; `Return` is a PHP keyword). `status` changes only through
 * Support\ReturnStateMachine; never assign it. Exposed by `public_id`.
 */
class OrderReturn extends Model
{
    use HasPublicId;

    protected $table = 'returns';

    protected $fillable = [
        'public_id', 'return_number', 'order_id', 'order_public_id', 'order_number', 'customer_id', 'customer_phone', 'status',
        'refund_method', 'refund_account_number', 'refund_account_name', 'refund_bank_name',
        'items_refund_total', 'delivery_refund', 'refund_total',
        'review_note', 'reviewed_by', 'reviewed_at', 'received_by', 'received_at', 'refunded_at', 'cancelled_at',
    ];

    protected function casts(): array
    {
        return [
            'status' => ReturnStatus::class,
            'items_refund_total' => MoneyCast::class,
            'delivery_refund' => MoneyCast::class,
            'refund_total' => MoneyCast::class,
            'reviewed_at' => 'datetime',
            'received_at' => 'datetime',
            'refunded_at' => 'datetime',
            'cancelled_at' => 'datetime',
        ];
    }

    public function items(): HasMany
    {
        return $this->hasMany(ReturnItem::class, 'return_id')->orderBy('id');
    }

    public function images(): HasMany
    {
        return $this->hasMany(ReturnImage::class, 'return_id')->orderBy('id');
    }
}
