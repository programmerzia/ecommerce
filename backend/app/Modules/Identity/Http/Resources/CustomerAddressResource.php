<?php

namespace App\Modules\Identity\Http\Resources;

use App\Modules\Geo\Contracts\DeliveryZoneResolver;
use App\Platform\Http\ApiException;
use App\Platform\Support\BdPhone;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** A saved address with its location names (EN/BN) and delivery zone from Geo, so checkout can prefill the form. */
class CustomerAddressResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        try {
            $area = app(DeliveryZoneResolver::class)->areaForUpazila($this->upazila_id);
        } catch (ApiException) {
            $area = null;   // the area was switched off since it was saved: the address is still shown, flagged
        }

        return [
            'id' => $this->public_id,
            'label' => $this->label,
            'recipient_name' => $this->recipient_name,
            'phone' => BdPhone::local($this->phone),
            'division' => ['id' => $this->division_id, 'name_en' => $area?->divisionNameEn, 'name_bn' => $area?->divisionNameBn],
            'district' => ['id' => $this->district_id, 'name_en' => $area?->districtNameEn, 'name_bn' => $area?->districtNameBn],
            'upazila' => ['id' => $this->upazila_id, 'name_en' => $area?->upazilaNameEn, 'name_bn' => $area?->upazilaNameBn],
            'address_line' => $this->address_line,
            'landmark' => $this->landmark,
            'is_default' => $this->is_default,
            'serviceable' => $area !== null,
            'delivery_zone' => $area === null ? null : ['code' => $area->zoneCode, 'name_en' => $area->zoneNameEn, 'name_bn' => $area->zoneNameBn],
            'created_at' => $this->created_at?->toIso8601String(),
        ];
    }
}
