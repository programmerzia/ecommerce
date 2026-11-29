<?php

namespace App\Modules\Engagement\Support;

use App\Platform\Http\ApiResponse;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Http\JsonResponse;

/** The standard paginated envelope with extra keys inside `meta` (rating breakdown, status counts). */
final class MetaResponse
{
    /**
     * @param  class-string  $resource
     * @param  array<string, mixed>  $meta
     */
    public static function paginated(LengthAwarePaginator $paginator, string $resource, array $meta): JsonResponse
    {
        $payload = ApiResponse::paginated($paginator, $resource)->getData(true);
        $payload['meta'] += $meta;

        return response()->json($payload);
    }
}
