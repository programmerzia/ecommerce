<?php

namespace App\Modules\Returns\Actions;

use App\Modules\Orders\Contracts\Actor;
use App\Modules\Returns\Contracts\ReturnStatus;
use App\Modules\Returns\Events\ReturnApproved;
use App\Modules\Returns\Events\ReturnCancelled;
use App\Modules\Returns\Events\ReturnRejected;
use App\Modules\Returns\Models\OrderReturn;
use App\Modules\Returns\Support\ReturnStateMachine;
use App\Platform\Http\ApiException;
use Illuminate\Support\Facades\DB;

/**
 * RET-02 staff decisions before the goods arrive: approve (requested -> approved), reject with a reason
 * (requested -> rejected; the units become returnable again), cancel (requested / approved / pickup_arranged ->
 * cancelled). Each in one transaction with the return row locked; the event goes out after commit.
 */
class ReviewReturn
{
    public function __construct(private ReturnStateMachine $machine) {}

    public function approve(string $publicId, int $staffId, ?string $note): OrderReturn
    {
        return $this->decide($publicId, [ReturnStatus::Requested], ReturnStatus::Approved, $staffId, $note, ReturnApproved::class);
    }

    public function reject(string $publicId, int $staffId, string $reason): OrderReturn
    {
        return $this->decide($publicId, [ReturnStatus::Requested], ReturnStatus::Rejected, $staffId, $reason, ReturnRejected::class);
    }

    public function cancel(string $publicId, int $staffId, ?string $note): OrderReturn
    {
        return $this->decide($publicId, [ReturnStatus::Requested, ReturnStatus::Approved, ReturnStatus::PickupArranged], ReturnStatus::Cancelled, $staffId, $note, ReturnCancelled::class);
    }

    /**
     * @param  list<ReturnStatus>  $from
     * @param  class-string  $event
     */
    private function decide(string $publicId, array $from, ReturnStatus $to, int $staffId, ?string $note, string $event): OrderReturn
    {
        return DB::transaction(function () use ($publicId, $from, $to, $staffId, $note, $event) {
            $return = self::locked($publicId);

            $changes = ['review_note' => $note, 'reviewed_by' => $staffId, 'reviewed_at' => now()];
            if ($to === ReturnStatus::Cancelled) {
                $changes = ['review_note' => $note ?? $return->review_note, 'cancelled_at' => now()];
            }
            $this->machine->move($return, $from, $to, Actor::staff($staffId), $note, $changes);

            $event::dispatch($return->id, $return->public_id, $return->return_number, $return->order_id, $return->customer_id, $return->customer_phone, $return->refund_total->poisha);

            return $return;
        }, 3);
    }

    /** @throws ApiException NOT_FOUND */
    public static function locked(string $publicId): OrderReturn
    {
        return OrderReturn::query()->where('public_id', $publicId)->lockForUpdate()->first()
            ?? throw new ApiException('NOT_FOUND', __('Return not found.'), 404);
    }
}
