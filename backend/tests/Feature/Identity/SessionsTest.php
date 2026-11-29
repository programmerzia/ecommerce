<?php

use App\Modules\Identity\Models\Customer;

function signIn(Customer $customer, string $device): string
{
    return $customer->createToken($device, ['customer'], now()->addDays(30))->plainTextToken;
}

it('lists the customer\'s sessions and marks the current one', function () {
    $customer = Customer::create(['phone' => '8801711223344', 'name' => 'A']);
    signIn($customer, 'Phone');
    $token = signIn($customer, 'Laptop');
    $other = Customer::create(['phone' => '8801711223355', 'name' => 'B']);
    signIn($other, 'Someone else');

    $response = $this->withToken($token)->getJson('/api/v1/auth/sessions')->assertOk()->assertJsonCount(2, 'data');
    $current = collect($response->json('data'))->firstWhere('current', true);
    expect($current['device'])->toBe('Laptop')->and(collect($response->json('data'))->where('current', true))->toHaveCount(1)
        ->and(array_keys($current))->toContain('id', 'created_at', 'last_used_at', 'expires_at');
});

it('does not list expired sessions', function () {
    $customer = Customer::create(['phone' => '8801711223344', 'name' => 'A']);
    $customer->createToken('Old', ['customer'], now()->subDay());
    $token = signIn($customer, 'New');

    $this->withToken($token)->getJson('/api/v1/auth/sessions')->assertJsonCount(1, 'data');
});

it('signs out one session, which stops working', function () {
    $customer = Customer::create(['phone' => '8801711223344', 'name' => 'A']);
    $phone = $customer->createToken('Phone', ['customer'], now()->addDays(30));
    $token = signIn($customer, 'Laptop');

    $this->withToken($token)->deleteJson('/api/v1/auth/sessions/'.$phone->accessToken->id)->assertOk();
    expect($customer->tokens()->count())->toBe(1);

    $this->withToken($phone->plainTextToken);
    app('auth')->forgetGuards();
    $this->withToken($phone->plainTextToken)->getJson('/api/v1/auth/profile')->assertUnauthorized();
});

it('signs out all the others and keeps the current one', function () {
    $customer = Customer::create(['phone' => '8801711223344', 'name' => 'A']);
    signIn($customer, 'Phone');
    signIn($customer, 'Tablet');
    $token = signIn($customer, 'Laptop');

    $this->withToken($token)->postJson('/api/v1/auth/sessions/revoke-others')->assertOk()->assertJsonPath('data.revoked', 2);
    expect($customer->tokens()->pluck('name')->all())->toBe(['Laptop']);
});

it('cannot revoke another customer\'s session', function () {
    $customer = Customer::create(['phone' => '8801711223344', 'name' => 'A']);
    $other = Customer::create(['phone' => '8801711223355', 'name' => 'B']);
    $theirs = $other->createToken('Theirs', ['customer'], now()->addDays(30))->accessToken->id;
    $token = signIn($customer, 'Mine');

    $this->withToken($token)->deleteJson("/api/v1/auth/sessions/{$theirs}")->assertNotFound();
    $this->withToken($token)->postJson('/api/v1/auth/sessions/revoke-others')->assertOk();
    expect($other->tokens()->count())->toBe(1);
});

it('requires sign-in', function () {
    $this->getJson('/api/v1/auth/sessions')->assertUnauthorized();
    $this->deleteJson('/api/v1/auth/sessions/1')->assertUnauthorized();
    $this->postJson('/api/v1/auth/sessions/revoke-others')->assertUnauthorized();
});
