<?php

namespace App\Modules\Identity\Actions;

use App\Modules\Identity\Models\Staff;
use App\Modules\Identity\Support\Permissions;
use App\Platform\Audit\Audit;
use App\Platform\Http\ApiException;
use Illuminate\Support\Facades\DB;
use Spatie\Permission\Models\Role;
use Spatie\Permission\PermissionRegistrar;

class DeleteRole
{
    /** @throws ApiException ROLE_PROTECTED (409) for `admin` and `super-admin`; ROLE_IN_USE (409) while staff still hold it; FORBIDDEN (403) for your own role */
    public function handle(Staff $actor, Role $role): void
    {
        DB::transaction(function () use ($actor, $role) {
            $role = Role::query()->where('guard_name', 'staff')->lockForUpdate()->findOrFail($role->id);

            if (in_array($role->name, ['admin', Permissions::SUPER_ADMIN], true)) {
                throw new ApiException('ROLE_PROTECTED', __('The :role role is built in and cannot be deleted.', ['role' => $role->name]), 409);
            }
            if ($actor->hasRole($role->name)) {
                throw new ApiException('FORBIDDEN', __('You cannot delete a role you hold yourself.'), 403);
            }
            $holders = DB::table('model_has_roles')->where('role_id', $role->id)->count();
            if ($holders > 0) {
                throw new ApiException('ROLE_IN_USE', __('This role is still given to :count staff. Move them to another role first.', ['count' => $holders]), 409, ['staff_count' => $holders]);
            }

            $before = ['name' => $role->name, 'permissions' => $role->permissions()->pluck('name')->sort()->values()->all()];
            $role->delete();
            app(PermissionRegistrar::class)->forgetCachedPermissions();

            Audit::record('role.deleted', $role, $before, null);
        });
    }
}
