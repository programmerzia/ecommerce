<?php

namespace App\Modules\Shipping\Events;

/** The parcel was handed to the courier (`picked_up`). Stock was deducted in the same transaction. After commit. */
final class ShipmentDispatched extends ShipmentEvent {}
