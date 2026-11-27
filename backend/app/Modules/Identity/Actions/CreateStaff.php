<?php

namespace App\Modules\Identity\Actions;

use App\Modules\Identity\Models\Staff;
use App\Modules\Identity\Support\Permissions;
use App\Modules\Identity\Support\SuperAdminGuard;
use App\Platform\Audit\Audit;
use Illuminate\Support\Facades\DB;

class CreateStaff
{
    /**
     * @param  array<string, mixed>  $data  validated by StoreStaffRequest: name, email, phone?, password, roles?
     */
    public function handle(Staff $actor, array $data): Staff
    {
        $roles = $data['roles'] ?? [];
        unset($data['roles']);

        if (in_array(Permissions::SUPER_ADMIN, $roles, true)) {
            SuperAdminGuard::ensureMayChangeSuperAdmin($actor);
        }

        return DB::transaction(function () use ($actor, $data, $roles) {
            $staff = Staff::create($data + ['is_active' => true]);
            $staff->syncRoles($roles);

            Audit::record('staff.created', $staff, null, ['name' => $staff->name, 'email' => $staff->email, 'roles' => $roles], $actor);

            return $staff->refresh();
        });
    }
}
