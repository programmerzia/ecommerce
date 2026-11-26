<?php

namespace App\Modules\Catalog\Http\Controllers\Admin;

use App\Modules\Catalog\Actions\AddProductImage;
use App\Modules\Catalog\Actions\DeleteProductImage;
use App\Modules\Catalog\Actions\ReorderProductImages;
use App\Modules\Catalog\Actions\UpdateProductImage;
use App\Modules\Catalog\Http\Requests\ReorderProductImagesRequest;
use App\Modules\Catalog\Http\Requests\StoreProductImageRequest;
use App\Modules\Catalog\Http\Requests\UpdateProductImageRequest;
use App\Modules\Catalog\Http\Resources\ProductImageResource;
use App\Modules\Catalog\Models\Product;
use App\Modules\Catalog\Models\ProductImage;
use App\Platform\Http\ApiResponse;
use Illuminate\Http\JsonResponse;

/** Every write returns the product's whole gallery in display order (the first image is primary). */
class ProductImageController
{
    public function store(StoreProductImageRequest $request, Product $product, AddProductImage $action): JsonResponse
    {
        return ApiResponse::created(ProductImageResource::gallery($action->handle($product, $request->validated())), __('Image added'));
    }

    public function update(UpdateProductImageRequest $request, Product $product, ProductImage $image, UpdateProductImage $action): JsonResponse
    {
        return ApiResponse::success(ProductImageResource::gallery($action->handle($product, $image, $request->validated())), __('Image updated'));
    }

    public function reorder(ReorderProductImagesRequest $request, Product $product, ReorderProductImages $action): JsonResponse
    {
        return ApiResponse::success(ProductImageResource::gallery($action->handle($product, $request->validated()['ids'])), __('Images reordered'));
    }

    public function destroy(Product $product, ProductImage $image, DeleteProductImage $action): JsonResponse
    {
        return ApiResponse::success(ProductImageResource::gallery($action->handle($product, $image)), __('Image deleted'));
    }
}
