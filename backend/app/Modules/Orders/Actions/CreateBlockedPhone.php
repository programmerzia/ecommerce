<?php

namespace App\Modules\Orders\Actions;

use App\Modules\Orders\Models\BlockedPhone;
use App\Platform\Audit\Audit;
use Illuminate\Support\Facades\DB;

class CreateBlockedPhone
{
    /** @param  array{phone: string, reason?: string|null}  $data  validated: phone is canonical */
    public function handle(array $data, int $staffId): BlockedPhone
    {
        return DB::transaction(function () use ($data, $staffId) {
            $blocked = BlockedPhone::create(['phone' => $data['phone'], 'reason' => $data['reason'] ?? null, 'created_by' => $staffId]);
            Audit::record('blocked_phone.created', $blocked, null, $blocked->only(['phone', 'reason']));

            return $blocked->refresh();
        });
    }
}
