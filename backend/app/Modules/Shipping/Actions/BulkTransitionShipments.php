<?php

namespace App\Modules\Shipping\Actions;

use App\Modules\Orders\Contracts\Actor;
use App\Modules\Shipping\Contracts\ShipmentStatus;
use App\Platform\Http\BulkResult;

/**
 * SHP-10 (reduced): move up to 100 shipments to one status. Every shipment goes through TransitionShipment (its own
 * transaction, history, tracking event and audit row), so an illegal move or a shipment already in that status is
 * reported for that shipment only.
 */
class BulkTransitionShipments
{
    public function __construct(private TransitionShipment $transition) {}

    /**
     * @param  list<string>  $ids  shipment public ids
     * @return array<string, mixed> see BulkResult
     */
    public function handle(string $action, array $ids, Actor $actor, ?string $note): array
    {
        $to = ShipmentStatus::from(str_replace('-', '_', $action));

        return BulkResult::run($action, array_values(array_unique($ids)), function (string $id) use ($to, $actor, $note) {
            return $this->transition->handle($id, $to, $actor, $note) ? __('Shipment updated') : __('Shipment already in that status');
        });
    }
}
