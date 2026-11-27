<?php

namespace App\Modules\Identity\Http\Controllers\Admin;

use App\Modules\Identity\Support\Permissions;
use App\Platform\Http\ApiResponse;
use Illuminate\Http\JsonResponse;
use Spatie\Permission\Models\Role;

/** The roles a staff member can be given, with what each allows (for the staff screen's role picker). */
class RoleController
{
    public function index(): JsonResponse
    {
        $roles = Role::query()->where('guard_name', 'staff')->with('permissions:id,name')->orderBy('name')->get()
            ->map(fn (Role $role) => [
                'name' => $role->name,
                'permissions' => $role->name === Permissions::SUPER_ADMIN ? Permissions::ALL : $role->permissions->pluck('name')->sort()->values()->all(),
            ])->values();

        return ApiResponse::success($roles);
    }
}
