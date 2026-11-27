<?php

namespace App\Modules\Orders\Actions;

use App\Modules\Orders\Models\BlockedPhone;
use App\Platform\Audit\Audit;
use Illuminate\Support\Facades\DB;

/** Only the reason can change: to block another number, add it and remove this one. */
class UpdateBlockedPhone
{
    public function handle(BlockedPhone $blocked, ?string $reason): BlockedPhone
    {
        return DB::transaction(function () use ($blocked, $reason) {
            $before = $blocked->only(['phone', 'reason']);
            $blocked->update(['reason' => $reason]);
            Audit::record('blocked_phone.updated', $blocked, $before, $blocked->only(['phone', 'reason']));

            return $blocked;
        });
    }
}
