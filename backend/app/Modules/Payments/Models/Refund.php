<?php

namespace App\Modules\Payments\Models;

use App\Modules\Payments\Contracts\RefundStatus;
use App\Platform\Money\MoneyCast;
use App\Platform\Support\HasPublicId;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** Money given back on a payment (PAY-08). Never deleted. `reason` holds the staff note. */
class Refund extends Model
{
    use HasPublicId;

    protected $fillable = [
        'public_id', 'payment_id', 'return_id', 'amount', 'method', 'status', 'reference', 'reason', 'requested_by',
        'approved_by', 'completed_at',
    ];

    protected function casts(): array
    {
        return [
            'status' => RefundStatus::class,
            'amount' => MoneyCast::class,
            'completed_at' => 'datetime',
        ];
    }

    public function payment(): BelongsTo
    {
        return $this->belongsTo(Payment::class);
    }
}
