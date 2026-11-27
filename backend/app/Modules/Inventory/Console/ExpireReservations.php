<?php

namespace App\Modules\Inventory\Console;

use App\Modules\Inventory\Contracts\StockLedger;
use App\Modules\Orders\Contracts\OrderCancellation;
use App\Platform\Http\ApiException;
use Illuminate\Console\Command;
use Throwable;

/**
 * INV-04, scheduled every minute: active reservations past `expires_at` (unpaid online orders; COD never expires)
 * are marked `expired` and their stock returned, and the unpaid order is cancelled through the Orders contract.
 *
 * Safe to overlap: each reference is settled by claim-then-update statements (a reservation can only leave
 * `active` once) and the order cancellation locks the order row, so two runs, or a run racing a customer's own
 * cancel, return stock exactly once. A failure on one reference is reported and does not stop the others.
 */
class ExpireReservations extends Command
{
    private const BATCH = 200;

    protected $signature = 'inventory:expire-reservations';

    protected $description = 'Expire lapsed stock reservations and cancel their unpaid orders';

    public function handle(StockLedger $stock, OrderCancellation $orders): int
    {
        $handled = 0;

        foreach ($stock->expiredReferences(now(), self::BATCH) as $reference) {
            try {
                $done = $reference['type'] === 'order'
                    ? $this->cancelOrder($stock, $orders, $reference['id'])
                    : $stock->expire($reference['type'], $reference['id']) > 0;
                $handled += $done ? 1 : 0;
            } catch (Throwable $e) {
                report($e);
            }
        }

        $this->info("Expired reservations of {$handled} reference(s).");

        return self::SUCCESS;
    }

    /** True when the order was cancelled (or never existed, so its holds were expired directly). */
    private function cancelOrder(StockLedger $stock, OrderCancellation $orders, string $orderPublicId): bool
    {
        try {
            return $orders->cancelIfUnpaid($orderPublicId, __('Payment was not completed in time.'));
        } catch (ApiException $e) {
            if ($e->errorCode !== 'NOT_FOUND') {
                throw $e;
            }
            $stock->expire('order', $orderPublicId);   // a hold with no order behind it

            return true;
        }
    }
}
