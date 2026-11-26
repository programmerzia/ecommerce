<?php

namespace App\Modules\Identity\Http\Controllers\Admin;

use App\Modules\Identity\Actions\LoginStaff;
use App\Modules\Identity\Http\Requests\StaffLoginRequest;
use App\Modules\Identity\Http\Resources\StaffResource;
use App\Platform\Http\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class StaffAuthController
{
    public function login(StaffLoginRequest $request, LoginStaff $action): JsonResponse
    {
        $result = $action->handle(
            $request->validated('email'),
            $request->validated('password'),
            $request->validated('device_name', 'admin-web'),
            $request->ip(),
        );

        return ApiResponse::success([
            'token' => $result['token'],
            'token_type' => 'Bearer',
            'expires_at' => $result['expires_at'],
            'staff' => StaffResource::make($result['staff']),
        ], __('Signed in'));
    }

    public function me(Request $request): JsonResponse
    {
        return ApiResponse::success(StaffResource::make($request->user()));
    }

    public function logout(Request $request): JsonResponse
    {
        $request->user()->currentAccessToken()->delete();

        return ApiResponse::success(null, __('Signed out'));
    }
}
