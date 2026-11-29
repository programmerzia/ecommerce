<?php

namespace App\Modules\Returns\Support;

use App\Modules\Orders\Contracts\Actor;
use App\Modules\Orders\Contracts\OrderHistory;
use App\Modules\Returns\Contracts\ReturnStatus;
use App\Modules\Returns\Models\OrderReturn;
use App\Platform\Audit\Audit;
use App\Platform\Http\ApiException;
use Illuminate\Support\Facades\DB;

/**
 * Every return status change: the `expectedFrom` guard (what the endpoint may act on), the transition map, a
 * compare-and-set `UPDATE returns SET status = :to WHERE id = :id AND status = :from`, the order's history row
 * (`machine = return`, through Orders' OrderHistory) and an audit row. Call inside the caller's transaction.
 */
class ReturnStateMachine
{
    public function __construct(private OrderHistory $history) {}

    /**
     * @param  list<ReturnStatus>  $expectedFrom
     * @param  array<string, mixed>  $changes  other columns to set in the same statement
     *
     * @throws ApiException INVALID_STATUS_TRANSITION (409)
     */
    public function move(OrderReturn $return, array $expectedFrom, ReturnStatus $to, Actor $actor, ?string $note = null, array $changes = []): void
    {
        $from = $return->status;
        if (! in_array($from, $expectedFrom, true) || ! ReturnTransitions::allows($from, $to)) {
            throw self::illegal($from, $to);
        }

        $affected = DB::table('returns')->where('id', $return->id)->where('status', $from->value)
            ->update([...$changes, 'status' => $to->value, 'updated_at' => now()]);
        if ($affected !== 1) {
            throw self::illegal(OrderReturn::query()->whereKey($return->id)->value('status'), $to);
        }

        $this->history->record($return->order_id, OrderHistory::MACHINE_RETURN, $from->value, $to->value, $actor,
            $note === null ? $return->return_number : $return->return_number.': '.$note);
        Audit::record('return.'.$to->value, $return, ['status' => $from->value], ['status' => $to->value, 'note' => $note]);

        $return->status = $to;
    }

    public static function illegal(ReturnStatus|string $from, ReturnStatus $to): ApiException
    {
        $from = $from instanceof ReturnStatus ? $from->value : $from;

        return new ApiException('INVALID_STATUS_TRANSITION', __('A return cannot move from :from to :to.', ['from' => $from, 'to' => $to->value]), 409, [
            'from' => $from, 'to' => $to->value,
        ]);
    }
}
