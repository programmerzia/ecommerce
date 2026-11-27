<?php

namespace App\Modules\Payments\Models;

use App\Modules\Payments\Contracts\PaymentStatus;
use App\Platform\Money\MoneyCast;
use Illuminate\Database\Eloquent\Model;

/** One per try with a provider (online methods only). */
class PaymentAttempt extends Model
{
    protected $fillable = [
        'payment_id', 'provider', 'provider_reference', 'provider_transaction_id', 'amount', 'status', 'redirect_url',
        'request_payload', 'response_payload', 'expires_at',
    ];

    protected function casts(): array
    {
        return [
            'status' => PaymentStatus::class,
            'amount' => MoneyCast::class,
            'request_payload' => 'array',
            'response_payload' => 'array',
            'expires_at' => 'datetime',
        ];
    }
}
