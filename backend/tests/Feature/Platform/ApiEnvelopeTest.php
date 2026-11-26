<?php

use App\Platform\Http\ApiException;
use App\Platform\Http\ApiResponse;
use Illuminate\Support\Facades\Route;

it('reports health in the success envelope', function () {
    $this->getJson('/api/v1/health')
        ->assertOk()
        ->assertJsonPath('success', true)
        ->assertJsonPath('data.status', 'ok')
        ->assertHeader('X-Request-Id');
});

it('returns the error envelope for unknown routes, even without an Accept header', function () {
    $this->get('/api/v1/does-not-exist')
        ->assertNotFound()
        ->assertExactJson(['success' => false, 'message' => 'Resource not found', 'code' => 'NOT_FOUND']);
});

it('returns field errors for validation failures', function () {
    $this->postJson('/api/v1/auth/send-otp', [])
        ->assertStatus(422)
        ->assertJsonPath('code', 'VALIDATION_FAILED')
        ->assertJsonStructure(['success', 'message', 'code', 'errors' => ['phone']]);
});

it('returns 401 with a stable code when a token is missing', function () {
    $this->getJson('/api/v1/auth/profile')->assertStatus(401)->assertJsonPath('code', 'UNAUTHENTICATED');
    $this->getJson('/api/v1/admin/auth/me')->assertStatus(401)->assertJsonPath('code', 'UNAUTHENTICATED');
});

it('renders ApiException with its code and status', function () {
    Route::middleware('api')->get('/api/v1/_test/out-of-stock', fn () => throw new ApiException('OUT_OF_STOCK', 'Only 2 left', 409, ['available' => 2]));

    $this->getJson('/api/v1/_test/out-of-stock')
        ->assertStatus(409)
        ->assertExactJson(['success' => false, 'message' => 'Only 2 left', 'code' => 'OUT_OF_STOCK', 'errors' => ['available' => 2]]);
});

it('never leaks exception details when debug is off', function () {
    config(['app.debug' => false]);
    Route::middleware('api')->get('/api/v1/_test/boom', fn () => throw new RuntimeException('SQLSTATE secret detail'));

    $this->getJson('/api/v1/_test/boom')
        ->assertStatus(500)
        ->assertExactJson(['success' => false, 'message' => 'Something went wrong', 'code' => 'SERVER_ERROR']);
});

it('sets the response language from Accept-Language', function () {
    $this->getJson('/api/v1/health', ['Accept-Language' => 'bn-BD,bn;q=0.9'])->assertHeader('Content-Language', 'bn');
    $this->getJson('/api/v1/health', ['Accept-Language' => 'fr'])->assertHeader('Content-Language', 'en');
});

it('replays the stored response for a repeated Idempotency-Key', function () {
    $calls = 0;
    Route::middleware(['api', 'idempotent'])->post('/api/v1/_test/orders', function () use (&$calls) {
        $calls++;

        return ApiResponse::created(['order_number' => 'ORD-'.$calls]);
    });

    $headers = ['Idempotency-Key' => 'key-123'];

    $first = $this->postJson('/api/v1/_test/orders', ['sku' => 'A'], $headers)->assertCreated();
    $second = $this->postJson('/api/v1/_test/orders', ['sku' => 'A'], $headers)->assertCreated()->assertHeader('Idempotent-Replayed', 'true');

    expect($calls)->toBe(1)
        ->and($second->json('data.order_number'))->toBe($first->json('data.order_number'));

    // Same key, different body: refused rather than silently replayed.
    $this->postJson('/api/v1/_test/orders', ['sku' => 'B'], $headers)->assertStatus(422)->assertJsonPath('code', 'IDEMPOTENCY_KEY_REUSED');

    // No key at all.
    $this->postJson('/api/v1/_test/orders', ['sku' => 'A'])->assertStatus(400)->assertJsonPath('code', 'IDEMPOTENCY_KEY_REQUIRED');
});
