<?php

namespace App\Platform\Http;

use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * The single place that builds the API envelope (docs/API_CONTRACT.md §2).
 * Controllers return these helpers and nothing else.
 */
final class ApiResponse
{
    public static function success(mixed $data = null, string $message = 'OK', int $status = 200): JsonResponse
    {
        return response()->json([
            'success' => true,
            'message' => $message,
            'data' => $data,
        ], $status);
    }

    public static function created(mixed $data = null, string $message = 'Created'): JsonResponse
    {
        return self::success($data, $message, 201);
    }

    /**
     * @param  class-string<JsonResource>  $resource
     * @param  array<string, mixed>  $extra  extra top-level keys next to `meta` (e.g. `facets`)
     * @param  array<string, mixed>  $meta  extra keys inside `meta` (e.g. `counts`)
     */
    public static function paginated(LengthAwarePaginator $paginator, string $resource, string $message = 'OK', array $extra = [], array $meta = []): JsonResponse
    {
        return response()->json([
            'success' => true,
            'message' => $message,
            'data' => $resource::collection($paginator->getCollection()),
            'meta' => [
                'current_page' => $paginator->currentPage(),
                'per_page' => $paginator->perPage(),
                'total' => $paginator->total(),
                'last_page' => $paginator->lastPage(),
            ] + $meta,
        ] + $extra);
    }

    /**
     * @param  array<string, mixed>|null  $errors
     * @param  array<string, string>  $headers
     */
    public static function error(string $message, string $code, int $status, ?array $errors = null, array $headers = []): JsonResponse
    {
        return response()->json(array_filter([
            'success' => false,
            'message' => $message,
            'code' => $code,
            'errors' => $errors,
        ], fn ($v) => $v !== null), $status, $headers);
    }
}
