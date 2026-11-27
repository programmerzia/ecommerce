<?php

namespace App\Modules\Orders\Http\Controllers;

use App\Modules\Orders\Actions\CancelOrder;
use App\Modules\Orders\Contracts\Actor;
use App\Modules\Orders\Http\Requests\CancelOrderRequest;
use App\Modules\Orders\Http\Requests\GuestCancelOrderRequest;
use App\Modules\Orders\Http\Requests\ListOrdersRequest;
use App\Modules\Orders\Http\Requests\TrackOrderRequest;
use App\Modules\Orders\Http\Resources\OrderResource;
use App\Modules\Orders\Http\Resources\OrderSummaryResource;
use App\Modules\Orders\Queries\OrderQueries;
use App\Platform\Http\ApiResponse;
use App\Platform\Http\Pagination;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/** ORD-04, ORD-05 customer side. Every lookup starts from the owner or the guest proof. */
class OrderController
{
    public function index(ListOrdersRequest $request, OrderQueries $orders): JsonResponse
    {
        return ApiResponse::paginated($orders->pageForCustomer($request->user()->id, Pagination::perPage($request)), OrderSummaryResource::class);
    }

    public function show(string $id, Request $request, OrderQueries $orders): JsonResponse
    {
        return ApiResponse::success(OrderResource::make($orders->ownedBy($request->user()->id, $id)));
    }

    public function track(TrackOrderRequest $request, OrderQueries $orders): JsonResponse
    {
        return ApiResponse::success(OrderResource::make($orders->byProof($request->input('order_number'), $request->input('phone'))));
    }

    public function cancel(string $id, CancelOrderRequest $request, OrderQueries $orders, CancelOrder $action): JsonResponse
    {
        $customerId = $request->user()->id;
        $order = $orders->ownedBy($customerId, $id);   // 404 unless it is theirs

        $action->cancel($order->public_id, Actor::customer($customerId), $request->input('reason'));

        return ApiResponse::success(OrderResource::make($orders->ownedBy($customerId, $id)), __('Order cancelled'));
    }

    public function guestCancel(GuestCancelOrderRequest $request, OrderQueries $orders, CancelOrder $action): JsonResponse
    {
        $order = $orders->byProof($request->input('order_number'), $request->input('phone'));

        $action->cancel($order->public_id, Actor::customer(null), $request->input('reason'));

        return ApiResponse::success(OrderResource::make($orders->byProof($request->input('order_number'), $request->input('phone'))), __('Order cancelled'));
    }
}
