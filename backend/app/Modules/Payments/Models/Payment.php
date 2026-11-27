<?php

namespace App\Modules\Payments\Models;

use App\Modules\Payments\Contracts\PaymentStatus;
use App\Platform\Money\MoneyCast;
use App\Platform\Support\HasPublicId;
use Illuminate\Database\Eloquent\Model;

/** One per order. `status` changes only through PaymentLifecycle; never assign it. */
class Payment extends Model
{
    use HasPublicId;

    protected $fillable = ['public_id', 'order_id', 'method', 'provider', 'amount', 'status', 'paid_at', 'refunded_amount'];

    protected $attributes = ['refunded_amount' => '0.00'];

    protected function casts(): array
    {
        return [
            'status' => PaymentStatus::class,
            'amount' => MoneyCast::class,
            'refunded_amount' => MoneyCast::class,
            'paid_at' => 'datetime',
        ];
    }
}
