<?php

namespace App\Modules\Payments\Models;

use App\Platform\Money\MoneyCast;
use Illuminate\Database\Eloquent\Model;

/** One provider call for a refund, or the record of a manual refund (`provider = manual`). */
class RefundTransaction extends Model
{
    public const MANUAL = 'manual';

    protected $fillable = ['refund_id', 'provider', 'provider_refund_id', 'amount', 'status', 'request_payload', 'response_payload'];

    protected function casts(): array
    {
        return [
            'amount' => MoneyCast::class,
            'request_payload' => 'array',
            'response_payload' => 'array',
        ];
    }
}
