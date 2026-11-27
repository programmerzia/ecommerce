<?php

namespace App\Modules\Notifications\Http\Controllers\Admin;

use App\Modules\Notifications\Actions\UpdateNotificationTemplate;
use App\Modules\Notifications\Http\Requests\UpdateNotificationTemplateRequest;
use App\Modules\Notifications\Http\Resources\NotificationTemplateResource;
use App\Modules\Notifications\Models\NotificationTemplate;
use App\Platform\Http\ApiResponse;
use Illuminate\Http\JsonResponse;

class NotificationTemplateController
{
    public function index(): JsonResponse
    {
        return ApiResponse::success(NotificationTemplateResource::collection(NotificationTemplate::query()->orderBy('event')->orderBy('channel')->get()));
    }

    public function update(UpdateNotificationTemplateRequest $request, NotificationTemplate $template, UpdateNotificationTemplate $action): JsonResponse
    {
        return ApiResponse::success(NotificationTemplateResource::make($action->handle($template, $request->validated())), __('Template updated'));
    }
}
