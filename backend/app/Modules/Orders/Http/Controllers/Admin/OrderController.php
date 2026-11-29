<?php

namespace App\Modules\Orders\Http\Controllers\Admin;

use App\Modules\Orders\Actions\AddOrderNote;
use App\Modules\Orders\Actions\BulkAdvanceOrders;
use App\Modules\Orders\Actions\CancelOrder;
use App\Modules\Orders\Actions\ClearOrderReview;
use App\Modules\Orders\Actions\StaffAdvanceOrder;
use App\Modules\Orders\Contracts\Actor;
use App\Modules\Orders\Http\Requests\AddOrderNoteRequest;
use App\Modules\Orders\Http\Requests\AdminCancelOrderRequest;
use App\Modules\Orders\Http\Requests\BulkOrdersRequest;
use App\Modules\Orders\Http\Requests\ClearOrderReviewRequest;
use App\Modules\Orders\Http\Requests\ListAdminOrdersRequest;
use App\Modules\Orders\Http\Requests\TransitionOrderRequest;
use App\Modules\Orders\Http\Resources\AdminOrderResource;
use App\Modules\Orders\Http\Resources\AdminOrderRowResource;
use App\Modules\Orders\Queries\OrderQueries;
use App\Platform\Http\ApiResponse;
use App\Platform\Http\Pagination;
use Illuminate\Http\JsonResponse;

/** ORD-06. Routes name the permission; each write is audited by the Action or by OrderLifecycle. */
class OrderController
{
    public function index(ListAdminOrdersRequest $request, OrderQueries $orders): JsonResponse
    {
        $filters = $request->safe()->only(['status', 'payment_method', 'payment_status', 'zone', 'date_from', 'date_to', 'q', 'needs_review', 'district_id', 'courier', 'has_shipment', 'coupon_code', 'min_total', 'max_total', 'sort']);

        return ApiResponse::paginated($orders->adminPage($filters, Pagination::perPage($request)), AdminOrderRowResource::class);
    }

    public function bulk(BulkOrdersRequest $request, BulkAdvanceOrders $action): JsonResponse
    {
        return ApiResponse::success($action->handle($request->input('action'), $request->input('ids'), $request->user()->id, $request->input('note'), $request->input('reason')), __('Bulk action finished'));
    }

    public function show(string $id, OrderQueries $orders): JsonResponse
    {
        return ApiResponse::success(AdminOrderResource::make($orders->forAdmin($id)));
    }

    public function confirm(string $id, TransitionOrderRequest $request, StaffAdvanceOrder $action, OrderQueries $orders): JsonResponse
    {
        $action->confirm($id, $request->user()->id, $request->input('note'));

        return ApiResponse::success(AdminOrderResource::make($orders->forAdmin($id)), __('Order confirmed'));
    }

    public function process(string $id, TransitionOrderRequest $request, StaffAdvanceOrder $action, OrderQueries $orders): JsonResponse
    {
        $action->process($id, $request->user()->id, $request->input('note'));

        return ApiResponse::success(AdminOrderResource::make($orders->forAdmin($id)), __('Order moved to processing'));
    }

    public function cancel(string $id, AdminCancelOrderRequest $request, CancelOrder $action, OrderQueries $orders): JsonResponse
    {
        $action->cancel($id, Actor::staff($request->user()->id), $request->input('reason'));

        return ApiResponse::success(AdminOrderResource::make($orders->forAdmin($id)), __('Order cancelled'));
    }

    public function clearReview(string $id, ClearOrderReviewRequest $request, ClearOrderReview $action, OrderQueries $orders): JsonResponse
    {
        $action->handle($id, $request->user()->id, $request->input('note'));

        return ApiResponse::success(AdminOrderResource::make($orders->forAdmin($id)), __('Risk review cleared'));
    }

    public function addNote(string $id, AddOrderNoteRequest $request, AddOrderNote $action, OrderQueries $orders): JsonResponse
    {
        $action->handle($id, $request->user()->id, $request->input('body'));

        return ApiResponse::created(AdminOrderResource::make($orders->forAdmin($id)), __('Note added'));
    }
}
