<?php

namespace App\Modules\Geo\Actions;

use App\Modules\Geo\Models\DeliveryZone;
use App\Platform\Audit\Audit;
use App\Platform\Money\Money;
use Illuminate\Support\Facades\DB;

/**
 * Reference example of an admin write: one transaction, typed money,
 * and an audit row describing the change.
 */
class UpdateDeliveryZone
{
    /**
     * @param  array{base_fee?: int, eta_min_days?: int, eta_max_days?: int, cod_available?: bool, is_active?: bool}  $input
     *                                                                                                                        `base_fee` is in poisha.
     */
    public function handle(DeliveryZone $zone, array $input): DeliveryZone
    {
        return DB::transaction(function () use ($zone, $input) {
            $before = $this->snapshot($zone);

            if (array_key_exists('base_fee', $input)) {
                $zone->base_fee = Money::fromPoisha($input['base_fee']);
                unset($input['base_fee']);
            }

            $zone->fill($input)->save();

            Audit::record('delivery_zone.updated', $zone, $before, $this->snapshot($zone));

            return $zone;
        });
    }

    /** @return array<string, mixed> */
    private function snapshot(DeliveryZone $zone): array
    {
        return [
            'base_fee' => $zone->base_fee->toDecimal(),
            'eta_min_days' => $zone->eta_min_days,
            'eta_max_days' => $zone->eta_max_days,
            'cod_available' => $zone->cod_available,
            'is_active' => $zone->is_active,
        ];
    }
}
