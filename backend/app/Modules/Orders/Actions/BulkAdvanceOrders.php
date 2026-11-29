<?php

namespace App\Modules\Orders\Actions;

use App\Modules\Orders\Contracts\Actor;
use App\Platform\Http\BulkResult;

/**
 * ORD-06 bulk: confirm, process or cancel up to 100 orders. Each order goes through the same single-order action as
 * the one-by-one endpoints (own transaction, own history and audit rows); an order that cannot make the move is
 * reported and the rest carry on.
 */
class BulkAdvanceOrders
{
    public function __construct(private StaffAdvanceOrder $advance, private CancelOrder $cancel) {}

    /**
     * @param  list<string>  $ids  order public ids
     * @return array<string, mixed> see BulkResult
     */
    public function handle(string $action, array $ids, int $staffId, ?string $note, ?string $reason): array
    {
        return BulkResult::run($action, array_values(array_unique($ids)), function (string $id) use ($action, $staffId, $note, $reason) {
            match ($action) {
                'confirm' => $this->advance->confirm($id, $staffId, $note),
                'process' => $this->advance->process($id, $staffId, $note),
                'cancel' => $this->cancel->cancel($id, Actor::staff($staffId), (string) $reason),
            };
        });
    }
}
