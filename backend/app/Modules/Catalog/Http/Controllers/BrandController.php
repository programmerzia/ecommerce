<?php

namespace App\Modules\Catalog\Http\Controllers;

use App\Modules\Catalog\Http\Resources\BrandResource;
use App\Modules\Catalog\Models\Brand;
use App\Platform\Http\ApiResponse;
use App\Platform\Http\Pagination;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/** Public, read-only endpoints. Customers see active rows only. */
class BrandController
{
    public function index(Request $request): JsonResponse
    {
        $brands = Brand::active()->orderBy('name_en')->paginate(Pagination::perPage($request));

        return ApiResponse::paginated($brands, BrandResource::class);
    }

    public function show(string $slug): JsonResponse
    {
        $brand = Brand::active()->where('slug', $slug)->firstOrFail();   // not found -> 404 NOT_FOUND

        return ApiResponse::success(BrandResource::make($brand));
    }
}
