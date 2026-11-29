<?php

namespace App\Modules\Identity\Http\Controllers;

use App\Platform\Http\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/** FND-07: a customer's sign-ins are their Sanctum tokens. Always scoped to the signed-in customer. */
class SessionController
{
    public function index(Request $request): JsonResponse
    {
        $customer = $request->user();
        $currentId = $customer->currentAccessToken()?->getKey();

        $sessions = $customer->tokens()->where(fn ($q) => $q->whereNull('expires_at')->orWhere('expires_at', '>', now()))
            ->orderByDesc('last_used_at')->orderByDesc('id')->get()
            ->map(fn ($t) => [
                'id' => $t->id,
                'device' => $t->name,
                'created_at' => $t->created_at?->toIso8601String(),
                'last_used_at' => $t->last_used_at?->toIso8601String(),
                'expires_at' => $t->expires_at?->toIso8601String(),
                'current' => $t->getKey() === $currentId,
            ]);

        return ApiResponse::success($sessions);
    }

    public function destroy(Request $request, int $id): JsonResponse
    {
        $request->user()->tokens()->whereKey($id)->firstOrFail()->delete();

        return ApiResponse::success(null, __('Session signed out'));
    }

    public function revokeOthers(Request $request): JsonResponse
    {
        $current = $request->user()->currentAccessToken();
        $revoked = $request->user()->tokens()->when($current !== null, fn ($q) => $q->whereKeyNot($current->getKey()))->delete();

        return ApiResponse::success(['revoked' => $revoked], __('Other sessions signed out'));
    }
}
