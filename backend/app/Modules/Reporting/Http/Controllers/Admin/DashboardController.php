<?php

namespace App\Modules\Reporting\Http\Controllers\Admin;

use App\Modules\Reporting\Http\Requests\ReportRequest;
use App\Modules\Reporting\Queries\DashboardReport;
use App\Platform\Http\ApiResponse;
use Illuminate\Http\JsonResponse;

/** RPT-01 `GET /admin/dashboard`: every KPI in one response, cached for a minute; RPT-02 adds `from`/`to` and the comparison. */
class DashboardController
{
    public function show(ReportRequest $request): JsonResponse
    {
        $explicit = $request->filled('from') || $request->filled('to');

        return ApiResponse::success(DashboardReport::get($explicit ? $request->range() : null));
    }
}
