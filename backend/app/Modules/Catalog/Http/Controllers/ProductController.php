<?php

namespace App\Modules\Catalog\Http\Controllers;

use App\Modules\Catalog\Http\Requests\ListProductsRequest;
use App\Modules\Catalog\Http\Requests\SuggestProductsRequest;
use App\Modules\Catalog\Http\Resources\PublicProductCardResource;
use App\Modules\Catalog\Queries\ProductDetail;
use App\Modules\Catalog\Queries\ProductListing;
use App\Modules\Catalog\Queries\ProductSuggest;
use App\Platform\Http\ApiResponse;
use App\Platform\Http\Pagination;
use Illuminate\Http\JsonResponse;

/** Public, read-only storefront endpoints. Only active products are visible. */
class ProductController
{
    public function index(ListProductsRequest $request): JsonResponse
    {
        $filters = ProductListing::resolve($request->filters());   // runs the search once
        $products = ProductListing::paginate($filters, Pagination::perPage($request));

        return ApiResponse::paginated($products, PublicProductCardResource::class, extra: ['facets' => ProductListing::facets($filters)]);
    }

    public function suggest(SuggestProductsRequest $request): JsonResponse
    {
        return ApiResponse::success(ProductSuggest::for(trim($request->string('q')->toString())));
    }

    public function show(string $slug): JsonResponse
    {
        return ApiResponse::success(ProductDetail::find($slug));   // draft, archived, deleted -> 404 NOT_FOUND
    }
}
