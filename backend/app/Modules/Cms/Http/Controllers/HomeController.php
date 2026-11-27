<?php

namespace App\Modules\Cms\Http\Controllers;

use App\Modules\Cms\Queries\HomeFeed;
use App\Platform\Http\ApiResponse;
use Illuminate\Http\JsonResponse;

/** CMS-01 `GET /home`: one cached response for the whole home page. */
class HomeController
{
    public function show(): JsonResponse
    {
        return ApiResponse::success(HomeFeed::get());
    }
}
