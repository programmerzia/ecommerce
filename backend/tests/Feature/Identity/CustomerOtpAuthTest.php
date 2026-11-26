<?php

use App\Modules\Identity\Models\Customer;
use App\Platform\Sms\SendSmsJob;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Queue;

beforeEach(function () {
    config(['platform.otp.fixed_code' => '123456']);
    Queue::fake();
});

it('signs a new customer in with phone and OTP, then serves and updates the profile', function () {
    $this->postJson('/api/v1/auth/send-otp', ['phone' => '01711-223344'])
        ->assertOk()
        ->assertJsonPath('data.expires_in', 120);

    Queue::assertPushed(SendSmsJob::class, fn (SendSmsJob $job) => $job->phone === '8801711223344' && str_contains($job->message, '123456'));

    $login = $this->postJson('/api/v1/auth/verify-otp', ['phone' => '+8801711223344', 'code' => '123456', 'name' => 'Farhana'])
        ->assertOk()
        ->assertJsonPath('data.is_new_customer', true)
        ->assertJsonPath('data.customer.phone', '01711223344')
        ->assertJsonPath('data.customer.name', 'Farhana');

    $customer = Customer::sole();
    expect($login->json('data.customer.id'))->toBe($customer->public_id)   // never the numeric id
        ->and($customer->phone)->toBe('8801711223344');

    $auth = ['Authorization' => 'Bearer '.$login->json('data.token')];

    $this->getJson('/api/v1/auth/profile', $auth)->assertOk()->assertJsonPath('data.phone_verified', true);
    $this->putJson('/api/v1/auth/profile', ['email' => 'farhana@example.com', 'locale' => 'en'], $auth)
        ->assertOk()->assertJsonPath('data.email', 'farhana@example.com');

    $this->postJson('/api/v1/auth/logout', [], $auth)->assertOk();
    Auth::forgetGuards();
    $this->getJson('/api/v1/auth/profile', $auth)->assertStatus(401);
});

it('signs an existing customer in without creating a duplicate', function () {
    Customer::create(['phone' => '8801711223344', 'name' => 'Existing']);

    $this->postJson('/api/v1/auth/send-otp', ['phone' => '01711223344'])->assertOk();
    $this->postJson('/api/v1/auth/verify-otp', ['phone' => '01711223344', 'code' => '123456', 'name' => 'Ignored'])
        ->assertOk()
        ->assertJsonPath('data.is_new_customer', false)
        ->assertJsonPath('data.customer.name', 'Existing');

    expect(Customer::count())->toBe(1);
});

it('rejects a wrong code, and locks the challenge after five wrong attempts', function () {
    $this->postJson('/api/v1/auth/send-otp', ['phone' => '01711223344'])->assertOk();

    foreach (range(1, 5) as $attempt) {
        $this->postJson('/api/v1/auth/verify-otp', ['phone' => '01711223344', 'code' => '000000'])
            ->assertStatus(422)->assertJsonPath('code', 'OTP_INVALID');
    }

    // The right code no longer works: the challenge is burnt.
    $this->postJson('/api/v1/auth/verify-otp', ['phone' => '01711223344', 'code' => '123456'])->assertStatus(422);
    expect(Customer::count())->toBe(0);
});

it('rejects an expired code and a code that was already used', function () {
    $this->postJson('/api/v1/auth/send-otp', ['phone' => '01711223344'])->assertOk();
    $this->postJson('/api/v1/auth/verify-otp', ['phone' => '01711223344', 'code' => '123456'])->assertOk();
    $this->postJson('/api/v1/auth/verify-otp', ['phone' => '01711223344', 'code' => '123456'])->assertStatus(422);

    $this->postJson('/api/v1/auth/send-otp', ['phone' => '01711223344'])->assertOk();
    $this->travel(121)->seconds();
    $this->postJson('/api/v1/auth/verify-otp', ['phone' => '01711223344', 'code' => '123456'])->assertStatus(422);
});

it('limits how many codes one phone number can request', function () {
    foreach (range(1, 3) as $i) {
        $this->postJson('/api/v1/auth/send-otp', ['phone' => '01711223344'])->assertOk();
    }

    $this->postJson('/api/v1/auth/send-otp', ['phone' => '01711223344'])
        ->assertStatus(429)
        ->assertJsonPath('code', 'OTP_RATE_LIMITED')
        ->assertHeader('Retry-After');

    Queue::assertPushed(SendSmsJob::class, 3);
});

it('refuses blocked customers', function () {
    Customer::create(['phone' => '8801711223344'])->forceFill(['status' => Customer::STATUS_BLOCKED])->save();

    $this->postJson('/api/v1/auth/send-otp', ['phone' => '01711223344'])->assertOk();
    $this->postJson('/api/v1/auth/verify-otp', ['phone' => '01711223344', 'code' => '123456'])
        ->assertStatus(403)->assertJsonPath('code', 'ACCOUNT_UNAVAILABLE');
});

it('ignores the fixed OTP code outside local and testing', function () {
    app()->detectEnvironment(fn () => 'production');

    $this->postJson('/api/v1/auth/send-otp', ['phone' => '01711223344'])->assertOk();

    $this->postJson('/api/v1/auth/verify-otp', ['phone' => '01711223344', 'code' => '123456'])->assertStatus(422);
});
