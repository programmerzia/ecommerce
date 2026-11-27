<?php

namespace App\Modules\Orders\Models;

use App\Modules\Orders\Contracts\OrderStatus;
use App\Platform\Money\MoneyCast;
use Illuminate\Database\Eloquent\Model;

/** The fulfilment unit (ADR-016): one per vendor per order; one per order while only the house vendor sells. */
class VendorOrder extends Model
{
    protected $fillable = [
        'order_id', 'vendor_id', 'sub_order_number', 'status', 'subtotal', 'discount_total', 'delivery_charge',
        'tax_total', 'commission_bps', 'commission_amount', 'net_payable',
    ];

    protected function casts(): array
    {
        return [
            'status' => OrderStatus::class,
            'subtotal' => MoneyCast::class,
            'discount_total' => MoneyCast::class,
            'delivery_charge' => MoneyCast::class,
            'tax_total' => MoneyCast::class,
            'commission_amount' => MoneyCast::class,
            'net_payable' => MoneyCast::class,
        ];
    }
}
