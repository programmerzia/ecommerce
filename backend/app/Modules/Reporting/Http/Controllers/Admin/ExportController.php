<?php

namespace App\Modules\Reporting\Http\Controllers\Admin;

use App\Modules\Reporting\Exports\CsvExport;
use App\Modules\Reporting\Exports\ExportCatalog;
use App\Modules\Reporting\Http\Requests\ExportRequest;
use App\Platform\Audit\Audit;
use App\Platform\Http\ApiException;
use Symfony\Component\HttpFoundation\StreamedResponse;

/** RPT-04 `GET /admin/exports/{type}`: the report as a CSV file, streamed, at most 50,000 rows, audited. */
class ExportController
{
    public function show(ExportRequest $request, string $type): StreamedResponse
    {
        if (! in_array($type, ExportCatalog::TYPES, true)) {
            throw new ApiException('NOT_FOUND', __('Unknown export type.'), 404);
        }

        $range = $request->range();
        $filters = $request->only(['group', 'group_by', 'category_id', 'brand_id', 'sort', 'slow_days']);
        $export = ExportCatalog::make($type, $range, $filters);

        Audit::record('report.exported', null, null, ['type' => $type, 'from' => $range->from, 'to' => $range->to, 'filters' => $filters]);

        return CsvExport::response("{$type}-{$range->from}-to-{$range->to}.csv", $export['header'], $export['rows']);
    }
}
