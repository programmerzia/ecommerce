<?php

namespace App\Platform\Money;

use Illuminate\Contracts\Database\Eloquent\CastsAttributes;
use Illuminate\Database\Eloquent\Model;
use InvalidArgumentException;

/**
 * Eloquent cast between a DECIMAL(12,2) column and {@see Money}.
 *
 * Usage: protected function casts(): array { return ['base_fee' => MoneyCast::class]; }
 *
 * @implements CastsAttributes<Money|null, Money|null>
 */
class MoneyCast implements CastsAttributes
{
    public function get(Model $model, string $key, mixed $value, array $attributes): ?Money
    {
        return $value === null ? null : Money::fromDecimal((string) $value);
    }

    public function set(Model $model, string $key, mixed $value, array $attributes): ?string
    {
        if ($value === null) {
            return null;
        }

        if (! $value instanceof Money) {
            throw new InvalidArgumentException("[{$key}] must be assigned a Money instance, never a raw number.");
        }

        return $value->toDecimal();
    }
}
