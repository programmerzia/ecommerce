<?php

namespace App\Modules\Shipping\Events;

/** The parcel was delivered. Payments marks a pending COD payment `paid` (PAY-09); Orders completes the order when every shipment is settled (SHP-07). After commit. */
final class ShipmentDelivered extends ShipmentEvent {}
