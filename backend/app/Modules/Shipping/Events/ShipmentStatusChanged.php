<?php

namespace App\Modules\Shipping\Events;

/** Any change of a shipment's status, creation (from null to `pending`) included. After commit. */
final class ShipmentStatusChanged extends ShipmentEvent {}
