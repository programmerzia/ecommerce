<?php

namespace App\Modules\Identity\Actions;

use App\Modules\Identity\Models\Staff;
use App\Modules\Identity\Support\Permissions;
use App\Modules\Identity\Support\RoleView;
use App\Platform\Audit\Audit;
use App\Platform\Http\ApiException;
use Illuminate\Support\Facades\DB;
use Spatie\Permission\Models\Role;
use Spatie\Permission\PermissionRegistrar;

/**
 * Creates a role or replaces a role's name and permissions. The rules that stop staff from raising their own access:
 * you can only give a permission you hold yourself, you cannot edit a role you hold, `super-admin` cannot be edited
 * and a built-in role keeps its name.
 */
class SaveRole
{
    /**
     * @param  list<string>  $permissions
     *
     * @throws ApiException FORBIDDEN (403), ROLE_PROTECTED (409)
     */
    public function handle(Staff $actor, ?Role $role, string $name, array $permissions): Role
    {
        $permissions = array_values(array_unique($permissions));

        return DB::transaction(function () use ($actor, $role, $name, $permissions) {
            if ($role !== null) {
                $role = Role::query()->where('guard_name', 'staff')->lockForUpdate()->findOrFail($role->id);
                $this->ensureEditable($actor, $role, $name);
            }

            $current = $role?->permissions()->pluck('name')->all() ?? [];
            foreach (array_diff($permissions, $current) as $permission) {
                if (! $actor->can($permission)) {
                    throw new ApiException('FORBIDDEN', __('You cannot give a permission you do not have yourself: :permission', ['permission' => $permission]), 403, ['permission' => $permission]);
                }
            }

            $before = $role === null ? null : ['name' => $role->name, 'permissions' => collect($current)->sort()->values()->all()];

            $role ??= new Role(['guard_name' => 'staff']);
            $role->name = $name;
            $role->save();
            $role->syncPermissions($permissions);
            app(PermissionRegistrar::class)->forgetCachedPermissions();

            Audit::record($before === null ? 'role.created' : 'role.updated', $role, $before, ['name' => $name, 'permissions' => collect($permissions)->sort()->values()->all()]);

            return $role->refresh();
        });
    }

    private function ensureEditable(Staff $actor, Role $role, string $newName): void
    {
        if ($role->name === Permissions::SUPER_ADMIN) {
            throw new ApiException('ROLE_PROTECTED', __('The super admin role cannot be changed.'), 409);
        }
        if ($actor->hasRole($role->name)) {
            throw new ApiException('FORBIDDEN', __('You cannot edit a role you hold yourself. Ask someone with another role.'), 403);
        }
        if ($newName !== $role->name && in_array($role->name, RoleView::builtIn(), true)) {
            throw new ApiException('ROLE_PROTECTED', __('A built-in role cannot be renamed.'), 409);
        }
    }
}
