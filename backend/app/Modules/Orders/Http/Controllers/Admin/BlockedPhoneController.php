<?php

namespace App\Modules\Orders\Http\Controllers\Admin;

use App\Modules\Orders\Actions\CreateBlockedPhone;
use App\Modules\Orders\Actions\DeleteBlockedPhone;
use App\Modules\Orders\Actions\UpdateBlockedPhone;
use App\Modules\Orders\Http\Requests\ListBlockedPhonesRequest;
use App\Modules\Orders\Http\Requests\StoreBlockedPhoneRequest;
use App\Modules\Orders\Http\Requests\UpdateBlockedPhoneRequest;
use App\Modules\Orders\Http\Resources\BlockedPhoneResource;
use App\Modules\Orders\Models\BlockedPhone;
use App\Platform\Http\ApiResponse;
use App\Platform\Http\Pagination;
use App\Platform\Http\Sorting;
use Illuminate\Http\JsonResponse;

/** ORD-07 (reduced scope): the COD phone blocklist. Read with `orders.view`, written with `orders.manage`. */
class BlockedPhoneController
{
    public function index(ListBlockedPhonesRequest $request): JsonResponse
    {
        $q = $request->validated('q');
        $digits = $q === null ? '' : preg_replace('/\D+/', '', $q);

        $rows = BlockedPhone::query()
            ->when($q, fn ($query) => $query->where(function ($w) use ($q, $digits) {
                $w->where('reason', 'like', '%'.addcslashes($q, '%_\\').'%');
                if (strlen($digits) >= 4) {
                    $w->orWhere('phone', 'like', '%'.ltrim($digits, '0').'%');
                }
            }))
            ->tap(fn ($query) => Sorting::apply($query, $request->validated('sort'), ListBlockedPhonesRequest::SORTS, '-created_at'))
            ->paginate(Pagination::perPage($request));

        return ApiResponse::paginated($rows, BlockedPhoneResource::class);
    }

    public function store(StoreBlockedPhoneRequest $request, CreateBlockedPhone $action): JsonResponse
    {
        return ApiResponse::created(BlockedPhoneResource::make($action->handle($request->validated(), $request->user()->id)), __('Phone blocked'));
    }

    public function update(UpdateBlockedPhoneRequest $request, BlockedPhone $blockedPhone, UpdateBlockedPhone $action): JsonResponse
    {
        return ApiResponse::success(BlockedPhoneResource::make($action->handle($blockedPhone, $request->validated('reason'))), __('Blocked phone updated'));
    }

    public function destroy(BlockedPhone $blockedPhone, DeleteBlockedPhone $action): JsonResponse
    {
        $action->handle($blockedPhone);

        return ApiResponse::success(null, __('Phone unblocked'));
    }
}
