<?php

namespace App\Platform\Settings;

use App\Platform\Audit\Audit;
use App\Platform\Money\Money;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use InvalidArgumentException;

/**
 * Typed, cached, audited key-value store for business settings.
 *
 *   Settings::get('return_window_days');                 // int
 *   Settings::get('free_delivery_threshold');    // Money
 *   Settings::set('return_window_days', 10, $staff);     // audited
 *
 * Keys must be declared in SettingDefinitions; unknown keys throw. Values are
 * cached forever as a single map and the cache is forgotten on every write.
 */
final class Settings
{
    public const CACHE_KEY = 'platform.settings';

    /** The cached public storefront subset (GET /settings/public); forgotten with the map above. */
    public const PUBLIC_CACHE_KEY = 'platform.settings.public';

    public static function get(string $key): mixed
    {
        $definition = SettingDefinitions::get($key);
        $stored = self::stored();

        return array_key_exists($key, $stored)
            ? self::fromStorage($definition, $stored[$key])
            : self::fromPlain($definition, $definition->default);
    }

    /**
     * Every known setting, keyed by name, cast to its type.
     *
     * @return array<string, mixed>
     */
    public static function all(): array
    {
        return collect(SettingDefinitions::all())->map(fn (SettingDefinition $d) => self::get($d->key))->all();
    }

    /** Money is passed as a Money object or integer poisha. */
    public static function set(string $key, mixed $value, ?Model $actor = null): void
    {
        self::setMany([$key => $value], $actor);
    }

    /**
     * Writes several settings in one transaction, one audit row per changed key.
     *
     * @param  array<string, mixed>  $values
     */
    public static function setMany(array $values, ?Model $actor = null): void
    {
        $definitions = array_map(fn (string $key) => SettingDefinitions::get($key), array_keys($values));

        DB::transaction(function () use ($values, $definitions, $actor) {
            foreach ($definitions as $definition) {
                $old = self::get($definition->key);
                $new = self::fromPlain($definition, $values[$definition->key]);

                if (self::toPlain($old) === self::toPlain($new)) {
                    continue;
                }

                Setting::updateOrCreate(
                    ['key' => $definition->key],
                    ['type' => $definition->type, 'value' => self::toStorage($definition, $new)],
                );

                Audit::record(
                    'setting.updated',
                    null,
                    [$definition->key => self::toPlain($old)],
                    [$definition->key => self::toPlain($new)],
                    $actor,
                );
            }
        });

        Cache::forget(self::CACHE_KEY);
        Cache::forget(self::PUBLIC_CACHE_KEY);
    }

    /** JSON-safe plain form of a cast value: Money becomes integer poisha. */
    public static function toPlain(mixed $value): mixed
    {
        return $value instanceof Money ? $value->poisha : $value;
    }

    /** @return array<string, string|null> */
    private static function stored(): array
    {
        return Cache::rememberForever(self::CACHE_KEY, fn () => Setting::query()->pluck('value', 'key')->all());
    }

    private static function fromStorage(SettingDefinition $d, ?string $raw): mixed
    {
        return match ($d->type) {
            'json' => $raw === null ? null : json_decode($raw, true, 512, JSON_THROW_ON_ERROR),
            default => self::fromPlain($d, $raw),
        };
    }

    /** Casts an input or default value to the setting's type. */
    private static function fromPlain(SettingDefinition $d, mixed $value): mixed
    {
        return match ($d->type) {
            'int' => self::integer($d, $value),
            'bool' => filter_var($value, FILTER_VALIDATE_BOOLEAN),
            'string' => (string) $value,
            'money' => $value instanceof Money ? $value : Money::fromPoisha(self::integer($d, $value)),
            'json' => $value,
            default => throw new InvalidArgumentException("Unsupported setting type [{$d->type}]."),
        };
    }

    private static function integer(SettingDefinition $d, mixed $value): int
    {
        if (is_int($value) || (is_string($value) && preg_match('/^-?\d+$/', $value))) {
            return (int) $value;
        }

        throw new InvalidArgumentException("Setting [{$d->key}] expects an integer, never a float.");
    }

    private static function toStorage(SettingDefinition $d, mixed $value): string
    {
        return match ($d->type) {
            'money' => (string) $value->poisha,
            'bool' => $value ? '1' : '0',
            'json' => json_encode($value, JSON_THROW_ON_ERROR),
            default => (string) $value,
        };
    }
}
