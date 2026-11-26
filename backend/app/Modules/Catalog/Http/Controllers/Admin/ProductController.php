<?php

namespace App\Modules\Catalog\Http\Controllers\Admin;

use App\Modules\Catalog\Actions\CreateProduct;
use App\Modules\Catalog\Actions\DeleteProduct;
use App\Modules\Catalog\Actions\UpdateProduct;
use App\Modules\Catalog\Enums\ProductStatus;
use App\Modules\Catalog\Http\Requests\StoreProductRequest;
use App\Modules\Catalog\Http\Requests\UpdateProductRequest;
use App\Modules\Catalog\Http\Resources\AdminProductResource;
use App\Modules\Catalog\Models\Category;
use App\Modules\Catalog\Models\Product;
use App\Platform\Http\ApiResponse;
use App\Platform\Http\Pagination;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class ProductController
{
    public function index(Request $request): JsonResponse
    {
        $filters = $request->validate([
            'q' => ['sometimes', 'string', 'max:100'],
            'status' => ['sometimes', Rule::enum(ProductStatus::class)],
            'category_id' => ['sometimes', 'integer', 'exists:categories,id'],   // includes its descendants
            'brand_id' => ['sometimes', 'integer'],
        ]);

        $products = Product::query()
            ->with(Product::adminRelations())
            ->when($filters['q'] ?? null, fn ($query, $q) => $query->where(fn ($w) => $w
                ->where('name_en', 'like', "%{$q}%")
                ->orWhere('name_bn', 'like', "%{$q}%")
                ->orWhere('slug', 'like', "%{$q}%")
                ->orWhereHas('variants', fn ($v) => $v->where('sku', 'like', "%{$q}%"))))
            ->when($filters['status'] ?? null, fn ($query, $status) => $query->where('status', $status))
            ->when($filters['category_id'] ?? null, fn ($query, $id) => $query->inCategoryTree(Category::withTrashed()->findOrFail($id)))
            ->when($filters['brand_id'] ?? null, fn ($query, $id) => $query->where('brand_id', $id))
            ->latest('id')
            ->paginate(Pagination::perPage($request));

        return ApiResponse::paginated($products, AdminProductResource::class);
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
