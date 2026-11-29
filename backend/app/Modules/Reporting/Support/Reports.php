<?php

namespace App\Modules\Reporting\Support;

use App\Platform\Money\Money;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\Cache;

/** Helpers every report shares: the 60 second cache of plain arrays, money wrapping and percentages. */
final class Reports
{
    public const TTL_SECONDS = 60;

    /**
     * @param  array<string, mixed>  $params
     * @param  callable(): array<string, mixed>  $build
     * @return array<string, mixed>
     */
    public static function cached(string $name, ReportRange $range, array $params, callable $build): array
    {
        ksort($params);
        $key = "reporting:{$name}:{$range->key()}:".md5(json_encode($params, JSON_THROW_ON_ERROR));

        // Plain arrays only: the cache refuses to unserialize objects such as Money.
        return Cache::remember($key, self::TTL_SECONDS,
            fn () => json_decode(json_encode($build(), JSON_THROW_ON_ERROR), true, 512, JSON_THROW_ON_ERROR));
    }

    public static function money(string|int|null $decimal): Money
    {
        return Money::fromDecimal((string) ($decimal ?? '0'));
    }

    /** Share of `$part` in `$whole` in basis points (1234 = 12.34%), `null` for an empty whole. */
    public static function shareBp(int $part, int $whole): ?int
    {
        return $whole === 0 ? null : intdiv($part * 10000 + intdiv($whole, 2), $whole);
    }

    /** Change from `$previous` to `$value` in basis points, `null` when there is nothing to compare with. */
    public static function changeBp(int $value, int $previous): ?int
    {
        if ($previous === 0) {
            return null;
        }

        return (int) round(($value - $previous) * 10000 / $previous);
    }

    /** Average of whole poisha, rounded down. */
    public static function average(Money $total, int $count): Money
    {
        return $count === 0 ? Money::zero() : Money::fromPoisha(intdiv($total->poisha, $count));
    }

    /**
     * The first day (`Y-m-d`) of every day, week (Monday) or month that touches the range, in order.
     *
     * @return list<string>
     */
    public static function buckets(ReportRange $range, string $group): array
    {
        $cursor = CarbonImmutable::parse($range->from);
        $last = CarbonImmutable::parse($range->to);
        $cursor = match ($group) {
            'week' => $cursor->startOfWeek(CarbonImmutable::MONDAY),
            'month' => $cursor->startOfMonth(),
            default => $cursor,
        };

        $out = [];
        while ($cursor <= $last) {
            $out[] = $cursor->toDateString();
            $cursor = match ($group) {
                'week' => $cursor->addWeek(),
                'month' => $cursor->addMonth(),
                default => $cursor->addDay(),
            };
        }

        return $out;
    }
}
