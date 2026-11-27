<?php

namespace App\Modules\Cms\Http\Controllers;

use App\Modules\Cms\Http\Resources\PublicPageLinkResource;
use App\Modules\Cms\Http\Resources\PublicPageResource;
use App\Modules\Cms\Models\Page;
use App\Platform\Http\ApiResponse;
use Illuminate\Http\JsonResponse;

/** CMS-02 public reads: published pages only. A draft is simply "not found". */
class PageController
{
    public function index(): JsonResponse
    {
        $pages = Page::query()->where('is_published', true)->orderBy('id')->get(['id', 'slug', 'title_en', 'title_bn']);

        return ApiResponse::success(PublicPageLinkResource::collection($pages));
    }

    public function show(string $slug): JsonResponse
    {
        $page = Page::query()->where('slug', $slug)->where('is_published', true)->firstOrFail();

        return ApiResponse::success(PublicPageResource::make($page));
    }
}
