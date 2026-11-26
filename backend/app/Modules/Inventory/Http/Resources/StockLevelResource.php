<?php

namespace App\Modules\Inventory\Http\Resources;

use App\Modules\Inventory\Contracts\StockLevel;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin StockLevel */
class StockLevelResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        return [
            'variant_id' => $this->variantId,
            'on_hand' => $this->onHand,
            'reserved' => $this->reserved,
            'available' => $this->available(),
        ];
    }
}
