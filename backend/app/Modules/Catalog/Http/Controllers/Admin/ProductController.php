<?php

namespace App\Modules\Catalog\Http\Controllers\Admin;

use App\Modules\Catalog\Actions\BulkProducts;
use App\Modules\Catalog\Actions\CreateProduct;
use App\Modules\Catalog\Actions\DeleteProduct;
use App\Modules\Catalog\Actions\DuplicateProduct;
use App\Modules\Catalog\Actions\ExportProducts;
use App\Modules\Catalog\Actions\ImportProducts;
use App\Modules\Catalog\Actions\UpdateProduct;
use App\Modules\Catalog\Http\Requests\BulkProductsRequest;
use App\Modules\Catalog\Http\Requests\ImportProductsRequest;
use App\Modules\Catalog\Http\Requests\ListAdminProductsRequest;
use App\Modules\Catalog\Http\Requests\StoreProductRequest;
use App\Modules\Catalog\Http\Requests\UpdateProductRequest;
use App\Modules\Catalog\Http\Resources\AdminProductResource;
use App\Modules\Catalog\Models\Product;
use App\Modules\Catalog\Queries\AdminProductQuery;
use App\Platform\Http\ApiResponse;
use App\Platform\Http\Pagination;
use Illuminate\Http\JsonResponse;
use Symfony\Component\HttpFoundation\StreamedResponse;

class ProductController
{
    public function index(ListAdminProductsRequest $request): JsonResponse
    {
        $products = AdminProductQuery::build($request->validated())
            ->with(Product::adminRelations())
            ->paginate(Pagination::perPage($request));

        return ApiResponse::paginated($products, AdminProductResource::class);
    }

    public function export(ListAdminProductsRequest $request, ExportProducts $action): StreamedResponse
    {
        return $action->handle($request->validated());
    }

    public function import(ImportProductsRequest $request, ImportProducts $action): JsonResponse
    {
        $dryRun = $request->boolean('dry_run');
        $report = $action->handle($request->file('file')->getRealPath(), $dryRun);

        return ApiResponse::success($report, $dryRun ? __('Import checked, nothing was changed') : __('Import finished'));
    }

    public function bulk(BulkProductsRequest $request, BulkProducts $action): JsonResponse
    {
        return ApiResponse::success($action->handle($request->validated()), __('Bulk action finished'));
    }

    public function duplicate(Product $product, DuplicateProduct $action): JsonResponse
    {
        return ApiResponse::created(AdminProductResource::make($action->handle($product)), __('Product duplicated'));
    }

    public function store(StoreProductRequest $request, CreateProduct $action): JsonResponse
    {
        $product = $action->handle($request->validated());

        return ApiResponse::created(AdminProductResource::make($product), __('Product created'));
    }

    public function show(Product $product): JsonResponse
    {
        return ApiResponse::success(AdminProductResource::make($product->load(Product::adminRelations())));
    }

    public function update(UpdateProductRequest $request, Product $product, UpdateProduct $action): JsonResponse
    {
        $product = $action->handle($product, $request->validated());

        return ApiResponse::success(AdminProductResource::make($product), __('Product updated'));
    }

    public function destroy(Product $product, DeleteProduct $action): JsonResponse
    {
        $action->handle($product);

        return ApiResponse::success(null, __('Product deleted'));
    }
}
