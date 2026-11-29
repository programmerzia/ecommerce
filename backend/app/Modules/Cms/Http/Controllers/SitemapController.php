<?php

namespace App\Modules\Cms\Http\Controllers;

use App\Modules\Cms\Actions\BuildSitemap;
use App\Platform\Http\ApiResponse;
use Illuminate\Http\JsonResponse;

/** CMS-03 (reduced): GET /sitemap. Public. */
class SitemapController
{
    public function show(BuildSitemap $action): JsonResponse
    {
        return ApiResponse::success($action->handle());
    }
}
