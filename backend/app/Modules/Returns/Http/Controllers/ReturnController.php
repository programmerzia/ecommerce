<?php

namespace App\Modules\Returns\Http\Controllers;

use App\Modules\Returns\Actions\RequestReturn;
use App\Modules\Returns\Http\Requests\GuestStoreReturnRequest;
use App\Modules\Returns\Http\Requests\StoreReturnRequest;
use App\Modules\Returns\Http\Resources\ReturnResource;
use App\Modules\Returns\Queries\ReturnQueries;
use App\Modules\Returns\Support\ReturnReason;
use App\Platform\Http\ApiResponse;
use App\Platform\Http\Pagination;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/** RET-01 customer side. Customer reads start from `$request->user()`; a guest proves the order like tracking does. */
class ReturnController
{
    public function reasons(): JsonResponse
    {
        return ApiResponse::success(array_map(fn (ReturnReason $r) => [
            'code' => $r->value, 'label_en' => $r->labelEn(), 'label_bn' => $r->labelBn(),
        ], ReturnReason::cases()));
    }

    public function index(Request $request, ReturnQueries $returns): JsonResponse
    {
        return ApiResponse::paginated($returns->pageForCustomer($request->user()->id, Pagination::perPage($request)), ReturnResource::class);
    }

    public function show(string $id, Request $request, ReturnQueries $returns): JsonResponse
    {
        return ApiResponse::success(ReturnResource::make($returns->ownedBy($request->user()->id, $id)));
    }

    public function store(string $id, StoreReturnRequest $request, RequestReturn $action, ReturnQueries $returns): JsonResponse
    {
        $return = $action->forCustomer($request->user()->id, $id, $request->payload());

        return ApiResponse::created(ReturnResource::make($returns->byPublicId($return->public_id)), __('Return requested'));
    }

    public function guestStore(GuestStoreReturnRequest $request, RequestReturn $action, ReturnQueries $returns): JsonResponse
    {
        $return = $action->forGuest($request->input('order_number'), $request->input('phone'), $request->payload());

        return ApiResponse::created(ReturnResource::make($returns->byPublicId($return->public_id)), __('Return requested'));
    }
}
