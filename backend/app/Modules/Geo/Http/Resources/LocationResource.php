<?php

namespace App\Modules\Geo\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** Shared shape for divisions, districts and upazilas. */
class LocationResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        // Divisions have no parent and only upazilas have a type, so emit just the columns the row has.
        return array_intersect_key(
            $this->resource->attributesToArray(),
            array_flip(['id', 'name_en', 'name_bn', 'division_id', 'district_id', 'type']),
        );
    }
}
