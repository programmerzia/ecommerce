<?php

namespace App\Modules\Identity\Actions;

use App\Modules\Identity\Models\Staff;
use App\Modules\Identity\Support\SuperAdminGuard;
use App\Platform\Audit\Audit;
use Illuminate\Support\Facades\DB;

class SetStaffActive
{
    /**
     * Deactivating signs the member out everywhere (tokens revoked) and blocks login. Nobody deactivates themselves,
     * and the last active super-admin can never be deactivated. Repeating a change is a no-op.
     */
    public function handle(Staff $actor, Staff $staff, bool $active): Staff
    {
        return DB::transaction(function () use ($actor, $staff, $active) {
            SuperAdminGuard::lockSuperAdmins();
            $staff = Staff::query()->lockForUpdate()->findOrFail($staff->id);

            if ($staff->is_active === $active) {
                return $staff;
            }

            if (! $active) {
                SuperAdminGuard::ensureNotSelf($actor, $staff);
                SuperAdminGuard::ensureNotLast($staff);
            }

            $staff->forceFill(['is_active' => $active])->save();
            if (! $active) {
                $staff->tokens()->delete();
            }

            Audit::record($active ? 'staff.activated' : 'staff.deactivated', $staff, ['is_active' => ! $active], ['is_active' => $active], $actor);

            return $staff;
        });
    }
}
