<?php

namespace App\Modules\Returns\Http\Controllers\Admin;

use App\Modules\Returns\Actions\ReceiveReturn;
use App\Modules\Returns\Actions\RefundReturn;
use App\Modules\Returns\Actions\ReviewReturn;
use App\Modules\Returns\Http\Requests\ListAdminReturnsRequest;
use App\Modules\Returns\Http\Requests\ReceiveReturnRequest;
use App\Modules\Returns\Http\Requests\RefundReturnRequest;
use App\Modules\Returns\Http\Requests\RejectReturnRequest;
use App\Modules\Returns\Http\Requests\ReturnNoteRequest;
use App\Modules\Returns\Http\Resources\AdminReturnResource;
use App\Modules\Returns\Http\Resources\AdminReturnRowResource;
use App\Modules\Returns\Queries\ReturnQueries;
use App\Platform\Http\ApiResponse;
use App\Platform\Http\Pagination;
use Illuminate\Http\JsonResponse;

/** RET-02, RET-03. Routes name the permission; every write is audited by the return state machine. */
class ReturnController
{
    public function index(ListAdminReturnsRequest $request, ReturnQueries $returns): JsonResponse
    {
        $filters = $request->safe()->only(['status', 'q', 'date_from', 'date_to']);

        return ApiResponse::paginated($returns->adminPage($filters, Pagination::perPage($request)), AdminReturnRowResource::class);
    }

    public function show(string $id, ReturnQueries $returns): JsonResponse
    {
        return ApiResponse::success(AdminReturnResource::make($returns->forAdmin($id)));
    }

    public function approve(string $id, ReturnNoteRequest $request, ReviewReturn $action, ReturnQueries $returns): JsonResponse
    {
        $action->approve($id, $request->user()->id, $request->input('note'));

        return ApiResponse::success(AdminReturnResource::make($returns->forAdmin($id)), __('Return approved'));
    }

    public function reject(string $id, RejectReturnRequest $request, ReviewReturn $action, ReturnQueries $returns): JsonResponse
    {
        $action->reject($id, $request->user()->id, $request->input('reason'));

        return ApiResponse::success(AdminReturnResource::make($returns->forAdmin($id)), __('Return rejected'));
    }

    public function cancel(string $id, ReturnNoteRequest $request, ReviewReturn $action, ReturnQueries $returns): JsonResponse
    {
        $action->cancel($id, $request->user()->id, $request->input('note'));

        return ApiResponse::success(AdminReturnResource::make($returns->forAdmin($id)), __('Return cancelled'));
    }

    public function receive(string $id, ReceiveReturnRequest $request, ReceiveReturn $action, ReturnQueries $returns): JsonResponse
    {
        $action->handle($id, $request->user()->id, $request->counts(), $request->input('note'));

        return ApiResponse::success(AdminReturnResource::make($returns->forAdmin($id)), __('Return received'));
    }

    public function refund(string $id, RefundReturnRequest $request, RefundReturn $action, ReturnQueries $returns): JsonResponse
    {
        $action->handle($id, $request->user()->id, $request->has('amount') ? (int) $request->input('amount') : null,
            $request->input('method'), $request->input('reference'), $request->input('note'));

        return ApiResponse::created(AdminReturnResource::make($returns->forAdmin($id)), __('Refund recorded'));
    }
}
