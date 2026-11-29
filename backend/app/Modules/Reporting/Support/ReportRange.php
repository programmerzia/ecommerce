<?php

namespace App\Modules\Reporting\Support;

use Carbon\CarbonImmutable;

/**
 * A report period: whole Asia/Dhaka days, `from` to `to` inclusive (max 366 days, default the last 30 days).
 * `start` and `end` are the same period as UTC instants, `end` exclusive, which is how the database stores time.
 */
final readonly class ReportRange
{
    public const MAX_DAYS = 366;

    public const DEFAULT_DAYS = 30;

    private function __construct(
        public string $from,
        public string $to,
        public CarbonImmutable $start,
        public CarbonImmutable $end,
        public string $offset,
        public string $timezone,
    ) {}

    public static function make(?string $from = null, ?string $to = null): self
    {
        $zone = (string) config('platform.business_timezone');
        $today = CarbonImmutable::now($zone)->startOfDay();
        $last = $to !== null ? CarbonImmutable::parse($to, $zone)->startOfDay() : $today;
        $first = $from !== null ? CarbonImmutable::parse($from, $zone)->startOfDay() : $last->subDays(self::DEFAULT_DAYS - 1);

        return new self($first->toDateString(), $last->toDateString(), $first->utc(), $last->addDay()->startOfDay()->utc(), $first->format('P'), $zone);
    }

    public function days(): int
    {
        return (int) $this->start->diffInDays($this->end);
    }

    /** The period of the same length immediately before this one. */
    public function previous(): self
    {
        $zone = $this->timezone;
        $first = CarbonImmutable::parse($this->from, $zone)->subDays($this->days());
        $last = CarbonImmutable::parse($this->from, $zone)->subDay();

        return new self($first->toDateString(), $last->toDateString(), $first->utc(), CarbonImmutable::parse($this->from, $zone)->utc(), $this->offset, $zone);
    }

    /** @return array{from: string, to: string, days: int, timezone: string} */
    public function toArray(): array
    {
        return ['from' => $this->from, 'to' => $this->to, 'days' => $this->days(), 'timezone' => $this->timezone];
    }

    public function key(): string
    {
        return $this->from.'_'.$this->to;
    }
}
