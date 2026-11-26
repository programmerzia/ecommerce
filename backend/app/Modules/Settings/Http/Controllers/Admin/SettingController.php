<?php

namespace App\Modules\Settings\Http\Controllers\Admin;

use App\Modules\Settings\Actions\UpdateSettings;
use App\Modules\Settings\Http\Requests\UpdateSettingsRequest;
use App\Modules\Settings\Http\Resources\SettingResource;
use App\Platform\Http\ApiResponse;
use App\Platform\Settings\SettingDefinitions;
use Illuminate\Http\JsonResponse;

class SettingController
{
    public function index(): JsonResponse
    {
        return ApiResponse::success(SettingResource::collection(array_values(SettingDefinitions::all())));
    }

    public function update(UpdateSettingsRequest $request, UpdateSettings $action): JsonResponse
    {
        $action->handle($request->validated('settings'), $request->user());

        return ApiResponse::success(SettingResource::collection(array_values(SettingDefinitions::all())), __('Settings updated'));
    }
}
