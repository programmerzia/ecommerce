<?php

namespace App\Modules\Settings\Http\Controllers;

use App\Modules\Settings\Actions\PublicSettings;
use App\Platform\Http\ApiResponse;
use Illuminate\Http\JsonResponse;

class PublicSettingController
{
    public function show(PublicSettings $action): JsonResponse
    {
        return ApiResponse::success($action->handle());
    }
}
