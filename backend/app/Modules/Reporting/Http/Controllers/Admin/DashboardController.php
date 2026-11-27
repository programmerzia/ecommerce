<?php

namespace App\Modules\Reporting\Http\Controllers\Admin;

use App\Modules\Reporting\Queries\DashboardReport;
use App\Platform\Http\ApiResponse;
use Illuminate\Http\JsonResponse;

/** RPT-01 `GET /admin/dashboard`: every KPI in one response, cached for a minute. */
class DashboardController
{
    public function show(): JsonResponse
    {
        return ApiResponse::success(DashboardReport::get());
    }
}
