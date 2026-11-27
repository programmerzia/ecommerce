<?php

namespace App\Modules\Checkout\Http\Controllers;

use App\Modules\Checkout\Actions\CalculateQuote;
use App\Modules\Checkout\Actions\ListPaymentMethods;
use App\Modules\Checkout\Actions\PlaceOrder;
use App\Modules\Checkout\Http\Requests\CalculateQuoteRequest;
use App\Modules\Checkout\Http\Requests\PaymentMethodsRequest;
use App\Modules\Checkout\Http\Requests\PlaceOrderRequest;
use App\Modules\Checkout\Http\Resources\PaymentMethodsResource;
use App\Modules\Checkout\Http\Resources\PlacedOrderResource;
use App\Modules\Checkout\Http\Resources\QuoteResource;
use App\Platform\Http\ApiResponse;
use Illuminate\Http\JsonResponse;

class CheckoutController
{
    public function calculate(CalculateQuoteRequest $request, CalculateQuote $action): JsonResponse
    {
        $quote = $action->handle($request, $request->integer('upazila_id'), $request->string('payment_method')->toString(), $request->customerId(), $request->customerPhone());

        return ApiResponse::success(QuoteResource::make($quote));
    }

    public function paymentMethods(PaymentMethodsRequest $request, ListPaymentMethods $action): JsonResponse
    {
        return ApiResponse::success(PaymentMethodsResource::make($action->handle($request, $request->integer('upazila_id'), $request->customerId(), $request->customerPhone())));
    }

    public function placeOrder(PlaceOrderRequest $request, PlaceOrder $action): JsonResponse
    {
        $placed = $action->handle($request, $request->payload(), $request->customerId());

        return ApiResponse::created(PlacedOrderResource::make($placed), __('Order placed'));
    }
}
