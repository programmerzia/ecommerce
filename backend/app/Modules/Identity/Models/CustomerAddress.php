<?php

namespace App\Modules\Identity\Models;

use App\Platform\Support\HasPublicId;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class CustomerAddress extends Model
{
    use HasPublicId;

    public const MAX_PER_CUSTOMER = 10;

    public const LABELS = ['home', 'office', 'other'];

    protected $fillable = [
        'customer_id', 'label', 'recipient_name', 'phone', 'division_id', 'district_id', 'upazila_id',
        'address_line', 'landmark', 'is_default',
    ];

    protected function casts(): array
    {
        return ['is_default' => 'boolean', 'division_id' => 'integer', 'district_id' => 'integer', 'upazila_id' => 'integer'];
    }

    public function customer(): BelongsTo
    {
        return $this->belongsTo(Customer::class);
    }
}
