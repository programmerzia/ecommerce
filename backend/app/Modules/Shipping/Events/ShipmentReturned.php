<?php

namespace App\Modules\Shipping\Events;

/** The parcel came back to the merchant (`returned_to_merchant`). Its items were restocked in the same transaction. Payments cancels a pending COD payment (PAY-09); Orders completes the order when every shipment is settled (SHP-07). After commit. */
final class ShipmentReturned extends ShipmentEvent {}
