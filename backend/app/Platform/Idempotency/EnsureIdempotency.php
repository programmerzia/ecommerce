<?php

namespace App\Platform\Idempotency;

use App\Platform\Http\ApiException;
use Closure;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Route middleware `idempotent`. Put it on every POST that creates money,
 * orders or stock movements (place-order, payment initiate, refund ...).
 *
 * The client sends `Idempotency-Key: <uuid>` and may safely retry on a flaky
 * mobile network: the first request runs, every identical retry gets the
 * stored response back with `Idempotent-Replayed: true`.
 *
 * Must run AFTER authentication so the key is scoped to the caller.
 */
class EnsureIdempotency
{
    /** A request that never finished (worker crash) blocks its key for this long. */
    private const IN_PROGRESS_TIMEOUT_SECONDS = 60;

    public function handle(Request $request, Closure $next): Response
    {
        $key = (string) $request->header('Idempotency-Key', '');

        if ($key === '' || strlen($key) > 100) {
            throw new ApiException('IDEMPOTENCY_KEY_REQUIRED', __('An Idempotency-Key header (max 100 chars) is required for this request'), 400);
        }

        $scope = self::scope($request);
        $requestHash = hash('sha256', $request->getContent());

        $record = $this->claim($scope, $key, $requestHash);

        if ($record instanceof Response) {
            return $record;
        }

        $response = $next($request);

        // A 5xx means we do not know the outcome was recorded; let the client retry for real.
        if ($response->getStatusCode() >= 500) {
            $record->delete();

            return $response;
        }

        $record->update([
            'status_code' => $response->getStatusCode(),
            'response_body' => $response->getContent(),
            'completed_at' => now(),
        ]);

        return $response;
    }

    /**
     * A stable, hashed fingerprint of this request's idempotency key, scoped to the owner exactly as the
     * middleware scopes it (caller, method, path). A handler that creates something can store it with a
     * unique index, so a retry after a 5xx (which frees the middleware's record) finds what was already
     * created instead of creating it twice. Null when the request carries no key.
     */
    public static function fingerprint(Request $request): ?string
    {
        $key = (string) $request->header('Idempotency-Key', '');

        return $key === '' || strlen($key) > 100 ? null : hash('sha256', self::scope($request).'|'.$key);
    }

    private static function scope(Request $request): string
    {
        return hash('sha256', implode('|', [self::caller($request), $request->method(), $request->path()]));
    }

    private function claim(string $scope, string $key, string $requestHash): IdempotencyKey|Response
    {
        try {
            return IdempotencyKey::create(['scope' => $scope, 'key' => $key, 'request_hash' => $requestHash]);
        } catch (UniqueConstraintViolationException) {
            $existing = IdempotencyKey::where('scope', $scope)->where('key', $key)->first();
        }

        if ($existing === null) {
            // Deleted between our insert and select (a failed first attempt). Start over.
            return $this->claim($scope, $key, $requestHash);
        }

        if (! hash_equals($existing->request_hash, $requestHash)) {
            throw new ApiException('IDEMPOTENCY_KEY_REUSED', __('This Idempotency-Key was already used with a different request body'), 422);
        }

        if ($existing->completed_at === null) {
            if ($existing->created_at->diffInSeconds(now()) > self::IN_PROGRESS_TIMEOUT_SECONDS) {
                $existing->delete();

                return $this->claim($scope, $key, $requestHash);
            }

            throw new ApiException('IDEMPOTENCY_IN_PROGRESS', __('The original request is still being processed'), 409);
        }

        return response($existing->response_body, $existing->status_code, [
            'Content-Type' => 'application/json',
            'Idempotent-Replayed' => 'true',
        ]);
    }

    private static function caller(Request $request): string
    {
        if ($user = $request->user()) {
            return $user::class.':'.$user->getAuthIdentifier();
        }

        return 'guest:'.($request->header('X-Guest-Token') ?: $request->ip());
    }
}
