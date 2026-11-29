<?php

namespace App\Platform\Http;

use Closure;
use Illuminate\Database\Eloquent\Builder as EloquentBuilder;
use Illuminate\Database\Query\Builder;

/**
 * `?sort=` for admin lists: a comma list of whitelisted keys, `-` in front for descending (`sort=-created_at,total`).
 * The whitelist maps the public key to a column (or a plain SQL expression owned by the code, never by the client).
 */
final class Sorting
{
    /**
     * Validation rule for the `sort` input of a FormRequest.
     *
     * @param  list<string>|array<string, string>  $allowed  keys (a list) or key => column
     * @return list<mixed>
     */
    public static function rule(array $allowed): array
    {
        $keys = array_is_list($allowed) ? $allowed : array_keys($allowed);

        return ['sometimes', 'string', 'max:100', function (string $attribute, mixed $value, Closure $fail) use ($keys) {
            $parts = explode(',', (string) $value);
            if (count($parts) > 3) {
                $fail(__('Sort by at most three columns.'));

                return;
            }
            foreach ($parts as $part) {
                if (! in_array(ltrim($part, '-'), $keys, true)) {
                    $fail(__('You can sort by: :columns.', ['columns' => implode(', ', $keys)]));

                    return;
                }
            }
        }];
    }

    /**
     * Applies the sort (already validated) or the default. A stable tie-breaker on `$tiebreaker` is added last.
     *
     * @param  EloquentBuilder<*>|Builder  $query
     * @param  list<string>|array<string, string>  $allowed
     * @param  string  $default  e.g. '-created_at'
     */
    public static function apply(EloquentBuilder|Builder $query, ?string $sort, array $allowed, string $default, string $tiebreaker = 'id'): void
    {
        $map = array_is_list($allowed) ? array_combine($allowed, $allowed) : $allowed;
        $applied = false;
        foreach (explode(',', $sort !== null && $sort !== '' ? $sort : $default) as $part) {
            $key = ltrim($part, '-');
            if (! isset($map[$key])) {
                continue;
            }
            $dir = str_starts_with($part, '-') ? 'desc' : 'asc';
            $col = $map[$key];
            if (preg_match('/^[A-Za-z0-9_.]+$/', $col) === 1) {
                $query->orderBy($col, $dir);
            } else {
                $query->orderByRaw("{$col} {$dir}");
            }
            $applied = true;
        }
        if (! $applied && $sort !== null && $sort !== '') {
            self::apply($query, null, $allowed, $default, $tiebreaker);

            return;
        }
        $query->orderByDesc($tiebreaker);
    }
}
