<?php

namespace App\Modules\Catalog\Http\Controllers;

use App\Modules\Catalog\Queries\CategoryCatalog;
use App\Platform\Http\ApiResponse;
use Illuminate\Http\JsonResponse;

/** Public, read-only endpoints. Customers see active rows only. */
class CategoryController
{
    public function index(): JsonResponse
    {
        return ApiResponse::success(CategoryCatalog::tree());
    }

    public function show(string $slug): JsonResponse
    {
        return ApiResponse::success(CategoryCatalog::detail($slug));   // not found -> 404 NOT_FOUND
    }
}
