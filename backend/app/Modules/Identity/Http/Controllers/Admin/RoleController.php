<?php

namespace App\Modules\Identity\Http\Controllers\Admin;

use App\Modules\Identity\Actions\DeleteRole;
use App\Modules\Identity\Actions\SaveRole;
use App\Modules\Identity\Http\Requests\RoleRequest;
use App\Modules\Identity\Support\PermissionCatalog;
use App\Modules\Identity\Support\RoleView;
use App\Platform\Http\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Spatie\Permission\Models\Role;

/** The roles of the staff screen's role picker and the role editor (permission `roles.manage` to change them). */
class RoleController
{
    public function index(): JsonResponse
    {
        $roles = Role::query()->where('guard_name', 'staff')->with('permissions:id,name')->orderBy('name')->get();
        $counts = RoleView::staffCounts($roles->pluck('id')->all());

        return ApiResponse::success($roles->map(fn (Role $role) => RoleView::of($role, $counts))->values());
    }

    /** Every permission, grouped by area with English and Bangla labels. */
    public function permissions(): JsonResponse
    {
        return ApiResponse::success(PermissionCatalog::grouped());
    }

    public function store(RoleRequest $request, SaveRole $action): JsonResponse
    {
        $role = $action->handle($request->user(), null, $request->validated('name'), $request->validated('permissions'));

        return ApiResponse::created(RoleView::of($role), __('Role created'));
    }

    public function update(RoleRequest $request, Role $role, SaveRole $action): JsonResponse
    {
        $role = $action->handle($request->user(), $role, $request->validated('name'), $request->validated('permissions'));

        return ApiResponse::success(RoleView::of($role), __('Role updated'));
    }

    public function destroy(Request $request, Role $role, DeleteRole $action): JsonResponse
    {
        $action->handle($request->user(), $role);

        return ApiResponse::success(null, __('Role deleted'));
    }
}
