<?php

namespace App\Modules\Identity\Http\Controllers\Admin;

use App\Platform\Audit\AuditLog;
use App\Platform\Http\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** Reference example of a paginated, filterable admin list. */
class AuditLogController
{
    public function index(Request $request): JsonResponse
    {
        $filters = $request->validate([
            'action' => ['sometimes', 'string', 'max:100'],
            'per_page' => ['sometimes', 'integer', 'min:1', 'max:100'],
        ]);

        $logs = AuditLog::query()
            ->when($filters['action'] ?? null, fn ($q, $action) => $q->where('action', $action))
            ->latest('id')
            ->paginate($filters['per_page'] ?? 20);

        return ApiResponse::paginated($logs, JsonResource::class);
    }
}
