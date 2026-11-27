<?php

namespace App\Modules\Inventory\Enums;

/** `stock_movements.type`. APP_FLOW §10 shows which counter each one moves. */
enum StockMovementType: string
{
    case Opening = 'opening';        // first count of a variant's stock      on_hand +
    case Purchase = 'purchase';      // stock received                         on_hand +
    case Reserve = 'reserve';        // order placed                           reserved +
    case Release = 'release';        // cancelled, unpaid or expired           reserved -
    case Expire = 'expire';          // unpaid online order past expires_at   reserved -
    case Sale = 'sale';              // handed to the courier                  on_hand -, reserved -
    case Return = 'return';          // sellable stock back                    on_hand +
    case Damage = 'damage';          // recorded, not restocked (Returns, later)
    case Adjustment = 'adjustment';  // manual count correction                on_hand +/-
}
