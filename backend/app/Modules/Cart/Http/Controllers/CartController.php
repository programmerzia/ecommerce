<?php

namespace App\Modules\Cart\Http\Controllers;

use App\Modules\Cart\Actions\AddCartItem;
use App\Modules\Cart\Actions\ApplyCoupon;
use App\Modules\Cart\Actions\ClearCart;
use App\Modules\Cart\Actions\MergeGuestCart;
use App\Modules\Cart\Actions\RemoveCartItem;
use App\Modules\Cart\Actions\RemoveCoupon;
use App\Modules\Cart\Actions\ShowCart;
use App\Modules\Cart\Actions\UpdateCartItem;
use App\Modules\Cart\Http\Requests\AddCartItemRequest;
use App\Modules\Cart\Http\Requests\ApplyCouponRequest;
use App\Modules\Cart\Http\Requests\CartRequest;
use App\Modules\Cart\Http\Requests\MergeCartRequest;
use App\Modules\Cart\Http\Requests\UpdateCartItemRequest;
use App\Modules\Cart\Http\Resources\CartResource;
use App\Platform\Http\ApiResponse;
use Illuminate\Http\JsonResponse;

/** Every method answers with the whole repriced cart (CartResource). */
class CartController
{
    public function show(CartRequest $request, ShowCart $action): JsonResponse
    {
        return ApiResponse::success(CartResource::make($action->handle($request->owner(required: false))));
    }

    public function addItem(AddCartItemRequest $request, AddCartItem $action): JsonResponse
    {
        $cart = $action->handle($request->owner(), $request->integer('variant_id'), $request->integer('quantity'));

        return ApiResponse::success(CartResource::make($cart), __('Added to cart'));
    }

    public function updateItem(UpdateCartItemRequest $request, int $item, UpdateCartItem $action): JsonResponse
    {
        return ApiResponse::success(CartResource::make($action->handle($request->owner(), $item, $request->integer('quantity'))));
    }

    public function removeItem(CartRequest $request, int $item, RemoveCartItem $action): JsonResponse
    {
        return ApiResponse::success(CartResource::make($action->handle($request->owner(), $item)));
    }

    public function clear(CartRequest $request, ClearCart $action): JsonResponse
    {
        return ApiResponse::success(CartResource::make($action->handle($request->owner())));
    }

    public function applyCoupon(ApplyCouponRequest $request, ApplyCoupon $action): JsonResponse
    {
        return ApiResponse::success(CartResource::make($action->handle($request->owner(), $request->string('code')->toString())), __('Coupon applied'));
    }

    public function removeCoupon(CartRequest $request, RemoveCoupon $action): JsonResponse
    {
        return ApiResponse::success(CartResource::make($action->handle($request->owner())));
    }

    public function merge(MergeCartRequest $request, MergeGuestCart $action): JsonResponse
    {
        return ApiResponse::success(CartResource::make($action->handle($request->user('customer')->getAuthIdentifier(), $request->guestToken())));
    }
}
