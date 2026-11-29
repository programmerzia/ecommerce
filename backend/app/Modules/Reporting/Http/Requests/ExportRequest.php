<?php

namespace App\Modules\Reporting\Http\Requests;

/** The same filters as the reports, for `GET /admin/exports/{type}` (permission `reports.export`). */
class ExportRequest extends ReportRequest
{
    protected string $permission = 'reports.export';
}
