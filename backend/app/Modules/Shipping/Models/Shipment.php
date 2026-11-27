<?php

namespace App\Modules\Shipping\Models;

use App\Modules\Shipping\Contracts\ShipmentStatus;
use App\Platform\Money\MoneyCast;
use App\Platform\Support\HasPublicId;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/** A parcel. `status` changes only through TransitionShipment; never assign it. Exposed by `public_id`. */
class Shipment extends Model
{
    use HasPublicId;

    protected $fillable = [
        'public_id', 'order_id', 'vendor_order_id', 'courier_id', 'courier_name', 'consignment_id', 'tracking_url', 'status',
        'cod_amount', 'delivery_fee', 'cod_fee', 'weight_grams', 'note', 'booked_at', 'picked_up_at', 'delivered_at',
        'returned_at', 'cancelled_at',
    ];

    protected $attributes = ['delivery_fee' => '0.00', 'cod_fee' => '0.00'];

    protected function casts(): array
    {
        return [
            'status' => ShipmentStatus::class,
            'cod_amount' => MoneyCast::class,
            'delivery_fee' => MoneyCast::class,
            'cod_fee' => MoneyCast::class,
            'weight_grams' => 'integer',
            'booked_at' => 'datetime',
            'picked_up_at' => 'datetime',
            'delivered_at' => 'datetime',
            'returned_at' => 'datetime',
            'cancelled_at' => 'datetime',
        ];
    }

    public function courier(): BelongsTo
    {
        return $this->belongsTo(Courier::class);
    }

    public function items(): HasMany
    {
        return $this->hasMany(ShipmentItem::class)->orderBy('id');
    }

    public function events(): HasMany
    {
        return $this->hasMany(ShipmentTrackingEvent::class)->orderBy('id');
    }
}
