<?php

namespace App\Modules\Payments\Queries;

use App\Modules\Payments\Contracts\PaymentReports;
use DateTimeInterface;
use Illuminate\Support\Facades\DB;
use InvalidArgumentException;

/** RPT-02: refunds for the sales report. */
class PaymentReportQueries implements PaymentReports
{
    public function refundsSeries(DateTimeInterface $from, DateTimeInterface $to, string $offset, string $group): array
    {
        if (! preg_match('/^[+-]\d{2}:\d{2}$/', $offset)) {
            throw new InvalidArgumentException("Not a UTC offset: [{$offset}]");
        }
        $local = "CONVERT_TZ(completed_at, '+00:00', '{$offset}')";
        $bucket = match ($group) {
            'day' => "DATE({$local})",
            'week' => "DATE_SUB(DATE({$local}), INTERVAL WEEKDAY({$local}) DAY)",
            'month' => "DATE_FORMAT({$local}, '%Y-%m-01')",
            default => throw new InvalidArgumentException("Unknown grouping [{$group}]"),
        };

        return DB::table('refunds')->where('status', 'completed')->where('completed_at', '>=', $from)->where('completed_at', '<', $to)
            ->selectRaw("{$bucket} as bucket, count(*) as refunds, coalesce(sum(amount), 0) as amount")
            ->groupByRaw($bucket)->orderBy('bucket')->get()
            ->map(fn ($r) => ['bucket' => (string) $r->bucket, 'refunds' => (int) $r->refunds, 'amount' => (string) $r->amount])->all();
    }
}
