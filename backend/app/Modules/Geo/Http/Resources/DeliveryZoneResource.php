<?php

namespace App\Modules\Geo\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class DeliveryZoneResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'code' => $this->code,
            'name_en' => $this->name_en,
            'name_bn' => $this->name_bn,
            'base_fee' => $this->base_fee,
            'eta_days' => ['min' => $this->eta_min_days, 'max' => $this->eta_max_days],
            'cod_available' => $this->cod_available,
            'is_active' => $this->is_active,
        ];
    }
}
