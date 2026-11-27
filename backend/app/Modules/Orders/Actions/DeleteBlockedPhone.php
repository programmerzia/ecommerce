<?php

namespace App\Modules\Orders\Actions;

use App\Modules\Orders\Models\BlockedPhone;
use App\Platform\Audit\Audit;
use Illuminate\Support\Facades\DB;

class DeleteBlockedPhone
{
    public function handle(BlockedPhone $blocked): void
    {
        DB::transaction(function () use ($blocked) {
            $before = $blocked->only(['phone', 'reason']);
            $blocked->delete();
            Audit::record('blocked_phone.deleted', $blocked, $before, null);
        });
    }
}
