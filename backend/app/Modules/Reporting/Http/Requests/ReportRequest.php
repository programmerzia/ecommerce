<?php

namespace App\Modules\Reporting\Http\Requests;

use App\Modules\Reporting\Queries\ProductReport;
use App\Modules\Reporting\Queries\SalesReport;
use App\Modules\Reporting\Support\ReportRange;
use Carbon\CarbonImmutable;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

/** The filters every report takes: `from` and `to` (Asia/Dhaka days, inclusive, max 366 days, default the last 30) plus the report-specific ones. */
class ReportRequest extends FormRequest
{
    protected string $permission = 'reports.view';

    public function authorize(): bool
    {
        return $this->user()->can($this->permission);
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'from' => ['sometimes', 'date_format:Y-m-d'],
            'to' => ['sometimes', 'date_format:Y-m-d'],
            'group' => ['sometimes', Rule::in(SalesReport::GROUPS)],
            'group_by' => ['sometimes', Rule::in(['product', 'variant'])],
            'category_id' => ['sometimes', 'integer', 'min:1'],
            'brand_id' => ['sometimes', 'integer', 'min:1'],
            'sort' => ['sometimes', Rule::in(ProductReport::SORTS)],
            'limit' => ['sometimes', 'integer', 'min:1', 'max:100'],
            'slow_days' => ['sometimes', 'integer', 'min:1', 'max:365'],
        ];
    }

    public function after(): array
    {
        return [function (Validator $v) {
            $from = $this->input('from');
            $to = $this->input('to');
            if ($v->errors()->hasAny(['from', 'to'])) {
                return;
            }
            $first = $from !== null ? CarbonImmutable::parse($from) : null;
            $last = $to !== null ? CarbonImmutable::parse($to) : null;
            if ($first && $last && $last < $first) {
                $v->errors()->add('to', __('The end date cannot be before the start date.'));
            } elseif ($first && $last && $first->diffInDays($last) + 1 > ReportRange::MAX_DAYS) {
                $v->errors()->add('to', __('A report covers at most :days days.', ['days' => ReportRange::MAX_DAYS]));
            } elseif ($first && ! $last && $first->diffInDays(CarbonImmutable::now(config('platform.business_timezone'))->startOfDay()) + 1 > ReportRange::MAX_DAYS) {
                $v->errors()->add('from', __('A report covers at most :days days.', ['days' => ReportRange::MAX_DAYS]));
            }
        }];
    }

    public function range(): ReportRange
    {
        return ReportRange::make($this->input('from'), $this->input('to'));
    }
}
