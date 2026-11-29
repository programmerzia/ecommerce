<?php

namespace App\Modules\Notifications\Http\Controllers\Admin;

use App\Modules\Notifications\Actions\ResendNotification;
use App\Modules\Notifications\Http\Requests\ListNotificationLogsRequest;
use App\Modules\Notifications\Http\Requests\ResendNotificationRequest;
use App\Modules\Notifications\Http\Resources\NotificationLogResource;
use App\Modules\Notifications\Models\NotificationLog;
use App\Platform\Http\ApiResponse;
use App\Platform\Http\Pagination;
use Illuminate\Http\JsonResponse;

class NotificationLogController
{
    public function index(ListNotificationLogsRequest $request): JsonResponse
    {
        $logs = NotificationLog::query()
            ->when($request->validated('status'), fn ($q, $v) => $q->where('status', $v))
            ->when($request->validated('event'), fn ($q, $v) => $q->where('event', $v))
            ->when($request->validated('channel'), fn ($q, $v) => $q->where('channel', $v))
            ->when($request->validated('recipient'), fn ($q, $v) => $q->where('recipient', 'like', $v.'%'))
            ->orderByDesc('id')
            ->paginate(Pagination::perPage($request));

        return ApiResponse::paginated($logs, NotificationLogResource::class);
    }

    public function resend(ResendNotificationRequest $request, NotificationLog $log, ResendNotification $action): JsonResponse
    {
        return ApiResponse::success(NotificationLogResource::make($action->handle($log)), __('Message queued again'));
    }
}
