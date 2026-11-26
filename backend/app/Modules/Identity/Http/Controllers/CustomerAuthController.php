<?php

namespace App\Modules\Identity\Http\Controllers;

use App\Modules\Identity\Actions\RequestOtp;
use App\Modules\Identity\Actions\VerifyOtpAndLogin;
use App\Modules\Identity\Http\Requests\SendOtpRequest;
use App\Modules\Identity\Http\Requests\UpdateProfileRequest;
use App\Modules\Identity\Http\Requests\VerifyOtpRequest;
use App\Modules\Identity\Http\Resources\CustomerResource;
use App\Platform\Http\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * Controllers stay this thin everywhere: validate (FormRequest), call one
 * Action, wrap the result in a Resource and the envelope.
 */
class CustomerAuthController
{
    public function sendOtp(SendOtpRequest $request, RequestOtp $action): JsonResponse
    {
        $result = $action->handle($request->phone(), ip: $request->ip());

        return ApiResponse::success($result, __('Verification code sent'));
    }

    public function verifyOtp(VerifyOtpRequest $request, VerifyOtpAndLogin $action): JsonResponse
    {
        $result = $action->handle(
            $request->phone(),
            $request->validated('code'),
            $request->validated('device_name', 'web'),
            $request->validated('name'),
        );

        return ApiResponse::success([
            'token' => $result['token'],
            'token_type' => 'Bearer',
            'expires_at' => $result['expires_at'],
            'is_new_customer' => $result['is_new'],
            'customer' => CustomerResource::make($result['customer']),
        ], __('Signed in'));
    }

    public function profile(Request $request): JsonResponse
    {
        return ApiResponse::success(CustomerResource::make($request->user()));
    }

    public function updateProfile(UpdateProfileRequest $request): JsonResponse
    {
        $request->user()->update($request->validated());

        return ApiResponse::success(CustomerResource::make($request->user()), __('Profile updated'));
    }

    public function logout(Request $request): JsonResponse
    {
        $request->user()->currentAccessToken()->delete();

        return ApiResponse::success(null, __('Signed out'));
    }
}
