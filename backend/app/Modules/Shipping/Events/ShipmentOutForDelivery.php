<?php

namespace App\Modules\Shipping\Events;

/** The parcel is out for delivery (also on a reattempt after `delivery_failed`). After commit. */
final class ShipmentOutForDelivery extends ShipmentEvent {}
