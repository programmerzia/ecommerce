<?php

namespace App\Platform\Money;

use InvalidArgumentException;
use JsonSerializable;

/**
 * BDT amount held as an integer number of poisha (1 taka = 100 poisha).
 *
 * This is the only type allowed to carry money through PHP code. It never
 * touches a float: MySQL stores DECIMAL(12,2), {@see MoneyCast} converts the
 * decimal string to poisha and back, and the API emits the integer.
 */
final readonly class Money implements JsonSerializable
{
    public const CURRENCY = 'BDT';

    private function __construct(public int $poisha) {}

    public static function zero(): self
    {
        return new self(0);
    }

    public static function fromPoisha(int $poisha): self
    {
        return new self($poisha);
    }

    /** Parses a decimal string such as "1450", "1450.5" or "-20.00". */
    public static function fromDecimal(string $decimal): self
    {
        $decimal = trim($decimal);

        if (! preg_match('/^(-?)(\d+)(?:\.(\d{1,2}))?$/', $decimal, $m)) {
            throw new InvalidArgumentException("Not a valid money amount: [{$decimal}]");
        }

        $poisha = ((int) $m[2]) * 100 + (int) str_pad($m[3] ?? '', 2, '0');

        return new self($m[1] === '-' ? -$poisha : $poisha);
    }

    /** Decimal string with exactly two places, suitable for a DECIMAL(12,2) column. */
    public function toDecimal(): string
    {
        $abs = abs($this->poisha);

        return ($this->poisha < 0 ? '-' : '').intdiv($abs, 100).'.'.str_pad((string) ($abs % 100), 2, '0', STR_PAD_LEFT);
    }

    public function plus(self $other): self
    {
        return new self($this->poisha + $other->poisha);
    }

    public function minus(self $other): self
    {
        return new self($this->poisha - $other->poisha);
    }

    public function times(int $quantity): self
    {
        return new self($this->poisha * $quantity);
    }

    /**
     * Takes a percentage expressed in basis points (10% = 1000, 7.5% = 750),
     * rounding half away from zero to the nearest poisha.
     */
    public function percentage(int $basisPoints): self
    {
        $raw = $this->poisha * $basisPoints;
        $rounded = intdiv(abs($raw) + 5000, 10000);

        return new self($raw < 0 ? -$rounded : $rounded);
    }

    public function min(self $other): self
    {
        return $this->poisha <= $other->poisha ? $this : $other;
    }

    public function max(self $other): self
    {
        return $this->poisha >= $other->poisha ? $this : $other;
    }

    public function isZero(): bool
    {
        return $this->poisha === 0;
    }

    public function isNegative(): bool
    {
        return $this->poisha < 0;
    }

    public function equals(self $other): bool
    {
        return $this->poisha === $other->poisha;
    }

    public function greaterThan(self $other): bool
    {
        return $this->poisha > $other->poisha;
    }

    public function greaterThanOrEqual(self $other): bool
    {
        return $this->poisha >= $other->poisha;
    }

    /** @return array{amount: int, currency: string} */
    public function jsonSerialize(): array
    {
        return ['amount' => $this->poisha, 'currency' => self::CURRENCY];
    }
}
