<?php

namespace App\Modules\Catalog\Http\Controllers\Admin;

use App\Modules\Catalog\Actions\CreateBrand;
use App\Modules\Catalog\Actions\DeleteBrand;
use App\Modules\Catalog\Actions\UpdateBrand;
use App\Modules\Catalog\Http\Requests\StoreBrandRequest;
use App\Modules\Catalog\Http\Requests\UpdateBrandRequest;
use App\Modules\Catalog\Http\Resources\BrandResource;
use App\Modules\Catalog\Models\Brand;
use App\Platform\Http\ApiResponse;
use App\Platform\Http\Pagination;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * Staff endpoints. Every method is: validated input -> one Action -> Resource.
 * If a method needs an `if`, that rule belongs in the Action.
 */
class BrandController
{
    public function index(Request $request): JsonResponse
    {
        $filters = $request->validate([
            'q' => ['sometimes', 'string', 'max:100'],
            'is_active' => ['sometimes', 'boolean'],
        ]);

        $brands = Brand::query()
            ->when($filters['q'] ?? null, fn ($query, $q) => $query->where(fn ($w) => $w
                ->where('name_en', 'like', "%{$q}%")
                ->orWhere('name_bn', 'like', "%{$q}%")
                ->orWhere('slug', 'like', "%{$q}%")))
            ->when(array_key_exists('is_active', $filters), fn ($query) => $query->where('is_active', $filters['is_active']))
            ->latest('id')
            ->paginate(Pagination::perPage($request));

        return ApiResponse::paginated($brands, BrandResource::class);
    }

    public function store(StoreBrandRequest $request, CreateBrand $action): JsonResponse
    {
        $brand = $action->handle($request->validated());

        return ApiResponse::created(BrandResource::make($brand), __('Brand created'));
    }

    public function show(Brand $brand): JsonResponse
    {
        return ApiResponse::success(BrandResource::make($brand));
    }

    public function update(UpdateBrandRequest $request, Brand $brand, UpdateBrand $action): JsonResponse
    {
        $brand = $action->handle($brand, $request->validated());

        return ApiResponse::success(BrandResource::make($brand), __('Brand updated'));
    }

    public function destroy(Brand $brand, DeleteBrand $action): JsonResponse
    {
        $action->handle($brand);

        return ApiResponse::success(null, __('Brand deleted'));
    }
}
