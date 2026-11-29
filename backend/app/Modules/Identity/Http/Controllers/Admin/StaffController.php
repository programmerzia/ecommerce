<?php

namespace App\Modules\Identity\Http\Controllers\Admin;

use App\Modules\Identity\Actions\CreateStaff;
use App\Modules\Identity\Actions\SetStaffActive;
use App\Modules\Identity\Actions\SyncStaffRoles;
use App\Modules\Identity\Actions\UpdateStaff;
use App\Modules\Identity\Http\Requests\ListStaffRequest;
use App\Modules\Identity\Http\Requests\StoreStaffRequest;
use App\Modules\Identity\Http\Requests\SyncStaffRolesRequest;
use App\Modules\Identity\Http\Requests\UpdateStaffRequest;
use App\Modules\Identity\Http\Resources\StaffMemberResource;
use App\Modules\Identity\Models\Staff;
use App\Platform\Http\ApiResponse;
use App\Platform\Http\Pagination;
use App\Platform\Http\Sorting;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/** FND-05. Staff are addressed by their numeric id. */
class StaffController
{
    public function index(ListStaffRequest $request): JsonResponse
    {
        $filters = $request->validated();

        $staff = Staff::query()->with('roles:id,name')
            ->when($filters['q'] ?? null, fn ($q, $v) => $q->where(fn ($w) => $w
                ->where('name', 'like', '%'.addcslashes($v, '%_\\').'%')
                ->orWhere('email', 'like', '%'.addcslashes($v, '%_\\').'%')))
            ->when($filters['role'] ?? null, fn ($q, $v) => $q->whereHas('roles', fn ($r) => $r->where('name', $v)))
            ->when(array_key_exists('is_active', $filters), fn ($q) => $q->where('is_active', $filters['is_active']))
            ->tap(fn ($q) => Sorting::apply($q, $filters['sort'] ?? null, ListStaffRequest::SORTS, 'name', 'id'))
            ->paginate(Pagination::perPage($request));

        return ApiResponse::paginated($staff, StaffMemberResource::class);
    }

    public function show(Staff $staff): JsonResponse
    {
        return ApiResponse::success(StaffMemberResource::make($staff->load('roles:id,name')));
    }

    public function store(StoreStaffRequest $request, CreateStaff $action): JsonResponse
    {
        $staff = $action->handle($request->user(), $request->validated());

        return ApiResponse::created(StaffMemberResource::make($staff->load('roles:id,name')), __('Staff member created'));
    }

    public function update(UpdateStaffRequest $request, Staff $staff, UpdateStaff $action): JsonResponse
    {
        $staff = $action->handle($request->user(), $staff, $request->validated());

        return ApiResponse::success(StaffMemberResource::make($staff->load('roles:id,name')), __('Staff member updated'));
    }

    public function syncRoles(SyncStaffRolesRequest $request, Staff $staff, SyncStaffRoles $action): JsonResponse
    {
        $staff = $action->handle($request->user(), $staff, $request->validated('roles'));

        return ApiResponse::success(StaffMemberResource::make($staff->load('roles:id,name')), __('Roles updated'));
    }

    public function activate(Request $request, Staff $staff, SetStaffActive $action): JsonResponse
    {
        return ApiResponse::success(StaffMemberResource::make($action->handle($request->user(), $staff, true)->load('roles:id,name')), __('Staff member activated'));
    }

    public function deactivate(Request $request, Staff $staff, SetStaffActive $action): JsonResponse
    {
        return ApiResponse::success(StaffMemberResource::make($action->handle($request->user(), $staff, false)->load('roles:id,name')), __('Staff member deactivated'));
    }
}
