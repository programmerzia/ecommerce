<?php

namespace App\Modules\Shipping\Support;

use App\Modules\Orders\Contracts\FulfilmentOrder;
use App\Modules\Shipping\Contracts\ShipmentView;

/** A shipment with the order it belongs to, for the admin shipment endpoints. */
final readonly class ShipmentDetail
{
    public function __construct(public ShipmentView $shipment, public FulfilmentOrder $order) {}
}
