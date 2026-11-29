<?php

namespace App\Platform\Http;

use Closure;
use Throwable;

/**
 * The shape of every admin bulk endpoint: each item is tried on its own, a failure never stops the rest, and the
 * response lists what happened to each id.
 *
 * `{ action, total, succeeded, failed, results: [{ id, success, message, code? }] }`
 */
final class BulkResult
{
    /**
     * @param  list<int|string>  $ids
     * @param  Closure(int|string): (string|null|void)  $each  does the work for one id; may return a message
     * @return array<string, mixed>
     */
    public static function run(string $action, array $ids, Closure $each): array
    {
        $results = [];
        foreach ($ids as $id) {
            try {
                $message = $each($id);
                $results[] = ['id' => $id, 'success' => true, 'message' => is_string($message) ? $message : __('Done')];
            } catch (ApiException $e) {
                $results[] = ['id' => $id, 'success' => false, 'message' => $e->getMessage(), 'code' => $e->errorCode];
            } catch (Throwable $e) {
                report($e);
                $results[] = ['id' => $id, 'success' => false, 'message' => __('Something went wrong'), 'code' => 'ERROR'];
            }
        }

        return self::wrap($action, $results);
    }

    /**
     * @param  list<array<string, mixed>>  $results
     * @return array<string, mixed>
     */
    public static function wrap(string $action, array $results): array
    {
        $succeeded = count(array_filter($results, fn ($r) => $r['success']));

        return ['action' => $action, 'total' => count($results), 'succeeded' => $succeeded, 'failed' => count($results) - $succeeded, 'results' => $results];
    }
}
