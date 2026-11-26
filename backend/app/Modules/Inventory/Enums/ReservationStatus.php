<?php

namespace App\Modules\Inventory\Enums;

/** `stock_reservations.status`. Only `active` holds stock; the other three are final. */
enum ReservationStatus: string
{
    case Active = 'active';
    case Committed = 'committed';    // became a sale at dispatch
    case Released = 'released';      // cancelled before dispatch
    case Expired = 'expired';        // unpaid online order past expires_at (INV-04)
}
