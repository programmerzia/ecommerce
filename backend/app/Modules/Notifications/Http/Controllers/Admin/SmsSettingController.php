<?php

namespace App\Modules\Notifications\Http\Controllers\Admin;

use App\Modules\Notifications\Actions\SendTestSms;
use App\Modules\Notifications\Actions\UpdateSmsSettings;
use App\Modules\Notifications\Http\Requests\TestSmsRequest;
use App\Modules\Notifications\Http\Requests\UpdateSmsSettingsRequest;
use App\Modules\Notifications\Http\Resources\SmsSettingsResource;
use App\Platform\Http\ApiResponse;
use App\Platform\Sms\SmsConfig;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class SmsSettingController
{
    public function show(Request $request): JsonResponse
    {
        abort_unless($request->user()->can('sms.configure'), 403);

        return ApiResponse::success(SmsSettingsResource::make(SmsConfig::current()));
    }

    public function update(UpdateSmsSettingsRequest $request, UpdateSmsSettings $action): JsonResponse
    {
        $action->handle($request->validated());

        return ApiResponse::success(SmsSettingsResource::make(SmsConfig::current()), __('SMS settings updated'));
    }

    public function test(TestSmsRequest $request, SendTestSms $action): JsonResponse
    {
        $result = $action->handle($request->phone(), $request->validated('message'));

        return ApiResponse::success(['status' => $result->status(), 'provider_ref' => $result->providerRef, 'error' => $result->error]);
    }
}
