<?php

namespace App\Modules\Cart\Http\Controllers;

use App\Modules\Cart\Actions\AddToWishlist;
use App\Modules\Cart\Actions\ListWishlist;
use App\Modules\Cart\Actions\RemoveFromWishlist;
use App\Modules\Cart\Http\Requests\AddToWishlistRequest;
use App\Platform\Http\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/** Customer only. Every method answers with the whole wishlist. */
class WishlistController
{
    public function index(Request $request, ListWishlist $action): JsonResponse
    {
        return ApiResponse::success($this->payload($action->handle($request->user()->getAuthIdentifier())));
    }

    public function store(AddToWishlistRequest $request, AddToWishlist $action): JsonResponse
    {
        return ApiResponse::success($this->payload($action->handle($request->user()->getAuthIdentifier(), $request->integer('product_id'))), __('Added to wishlist'));
    }

    public function destroy(Request $request, int $productId, RemoveFromWishlist $action): JsonResponse
    {
        return ApiResponse::success($this->payload($action->handle($request->user()->getAuthIdentifier(), $productId)));
    }

    /** @param  list<array<string, mixed>>  $items */
    private function payload(array $items): array
    {
        return ['items' => $items, 'count' => count($items)];
    }
}
