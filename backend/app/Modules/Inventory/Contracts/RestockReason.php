<?php

namespace App\Modules\Inventory\Contracts;

/** Why stock is added to `on_hand` through StockLedger::restock(). Each one is a movement type in the ledger. */
enum RestockReason: string
{
    case Opening = 'opening';       // first count when a variant starts being stocked (also the demo seeder)
    case Purchase = 'purchase';     // stock received from a supplier
    case Return = 'return';         // a sellable parcel or item came back
}
