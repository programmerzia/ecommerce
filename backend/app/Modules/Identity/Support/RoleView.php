<?php

namespace App\Modules\Identity\Support;

use Illuminate\Support\Facades\DB;
use Spatie\Permission\Models\Role;

/** The JSON of a role (one shape for the list and the writes). */
final class RoleView
{
    /** @return list<string> the roles that belong to the system and cannot be renamed or deleted */
    public static function builtIn(): array
    {
        return [Permissions::SUPER_ADMIN, ...array_keys(Permissions::ROLES)];
    }

    /**
     * @param  array<int, int>|null  $staffCounts  role id => staff holding it (loaded once for a list)
     * @return array<string, mixed>
     */
    public static function of(Role $role, ?array $staffCounts = null): array
    {
        $role->loadMissing('permissions:id,name');
        $count = $staffCounts !== null ? ($staffCounts[$role->id] ?? 0) : self::staffCounts([$role->id])[$role->id] ?? 0;

        return [
            'id' => $role->id,
            'name' => $role->name,
            'is_built_in' => in_array($role->name, self::builtIn(), true),
            'staff_count' => $count,
            'permissions' => $role->name === Permissions::SUPER_ADMIN ? Permissions::ALL : $role->permissions->pluck('name')->sort()->values()->all(),
        ];
    }

    /**
     * @param  list<int>  $roleIds
     * @return array<int, int>
     */
    public static function staffCounts(array $roleIds): array
    {
        return DB::table('model_has_roles')->whereIn('role_id', $roleIds)->groupBy('role_id')
            ->selectRaw('role_id, count(*) as total')->pluck('total', 'role_id')->map(fn ($n) => (int) $n)->all();
    }
}
