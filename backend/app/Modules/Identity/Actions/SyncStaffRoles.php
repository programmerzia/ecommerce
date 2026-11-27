<?php

namespace App\Modules\Identity\Actions;

use App\Modules\Identity\Models\Staff;
use App\Modules\Identity\Support\Permissions;
use App\Modules\Identity\Support\SuperAdminGuard;
use App\Platform\Audit\Audit;
use Illuminate\Support\Facades\DB;

class SyncStaffRoles
{
    /**
     * Replaces the member's roles. Rules: nobody changes their own roles; only a super-admin grants or removes
     * `super-admin`; the last active super-admin keeps the role. The member's tokens stay valid: permissions are
     * read from their roles on every request.
     *
     * @param  list<string>  $roles
     */
    public function handle(Staff $actor, Staff $staff, array $roles): Staff
    {
        return DB::transaction(function () use ($actor, $staff, $roles) {
            SuperAdminGuard::lockSuperAdmins();
            $staff = Staff::query()->lockForUpdate()->findOrFail($staff->id);

            $before = $staff->getRoleNames()->sort()->values()->all();
            $after = collect($roles)->unique()->sort()->values()->all();

            if ($before === $after) {
                return $staff;
            }

            SuperAdminGuard::ensureNotSelf($actor, $staff);

            $hadSuper = in_array(Permissions::SUPER_ADMIN, $before, true);
            $willHaveSuper = in_array(Permissions::SUPER_ADMIN, $after, true);
            if ($hadSuper !== $willHaveSuper) {
                SuperAdminGuard::ensureMayChangeSuperAdmin($actor);
            }
            if ($hadSuper && ! $willHaveSuper) {
                SuperAdminGuard::ensureNotLast($staff);
            }

            $staff->syncRoles($after);

            Audit::record('staff.roles_changed', $staff, ['roles' => $before], ['roles' => $after], $actor);

            return $staff->refresh();
        });
    }
}
