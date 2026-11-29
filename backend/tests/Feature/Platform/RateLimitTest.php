<?php

use App\Modules\Identity\Models\Customer;
use Illuminate\Support\Facades\Cache;

beforeEach(function () {
    Cache::flush();
    config([
        'platform.http.rate_limit_guest_per_minute' => 2,
        'platform.http.rate_limit_user_per_minute' => 5,
        'platform.http.rate_limit_ssr_per_minute' => 50,
        'platform.http.internal_secret' => 'shared-secret-value',
    ]);
});

/** A request that reaches the API as the Next server (REMOTE_ADDR) on behalf of a visitor (X-Forwarded-For). */
function viaProxy(string $remote, ?string $forwarded, array $headers = [])
{
    return test()->withServerVariables(['REMOTE_ADDR' => $remote])
        ->withHeaders(array_filter(['X-Forwarded-For' => $forwarded] + $headers));
}

function forgetGuards(): void
{
    // One app instance serves every request of a test: drop the cached guard users so the next token is looked up.
    app('auth')->forgetGuards();
}

function hit(int $times, callable $make): array
{
    $codes = [];
    for ($i = 0; $i < $times; $i++) {
        $codes[] = $make()->getJson('/api/v1/health')->status();
    }

    return $codes;
}

it('gives each real client behind a trusted proxy its own bucket', function () {
    expect(hit(3, fn () => viaProxy('127.0.0.1', '198.51.100.1')))->toBe([200, 200, 429]);
    expect(hit(2, fn () => viaProxy('127.0.0.1', '198.51.100.2')))->toBe([200, 200]);
});

it('ignores X-Forwarded-For from an address that is not a trusted proxy', function () {
    // Rotating the forged value must not escape the limit: the bucket is the caller's own address.
    $codes = [];
    foreach (['198.51.100.10', '198.51.100.11', '198.51.100.12'] as $forged) {
        $codes[] = viaProxy('203.0.113.9', $forged)->getJson('/api/v1/health')->status();
    }

    expect($codes)->toBe([200, 200, 429]);
});

it('uses the address the trusted proxy appended, not a value the client prepended', function () {
    $codes = [];
    foreach (['1.1.1.1', '2.2.2.2', '3.3.3.3'] as $forged) {
        $codes[] = viaProxy('127.0.0.1', $forged.', 198.51.100.50')->getJson('/api/v1/health')->status();
    }

    expect($codes)->toBe([200, 200, 429]);
});

it('gives server-side rendering calls with the shared secret a separate generous bucket', function () {
    $ssr = fn () => viaProxy('127.0.0.1', null, ['X-Internal-Secret' => 'shared-secret-value']);

    expect(array_unique(hit(10, $ssr)))->toBe([200]);
    // ...and they do not consume the guest bucket of the same address.
    expect(hit(2, fn () => viaProxy('127.0.0.1', null)))->toBe([200, 200]);
});

it('falls back to the normal guest limit for a wrong or missing secret, or when none is configured', function () {
    expect(hit(3, fn () => viaProxy('127.0.0.1', '198.51.100.20', ['X-Internal-Secret' => 'wrong'])))->toBe([200, 200, 429]);

    config(['platform.http.internal_secret' => '']);
    expect(hit(3, fn () => viaProxy('127.0.0.1', '198.51.100.21', ['X-Internal-Secret' => ''])))->toBe([200, 200, 429]);
});

it('keys signed-in customers and staff by user, not by address', function () {
    $a = Customer::create(['phone' => '8801711000001', 'name' => 'A'])->createToken('t')->plainTextToken;
    $b = Customer::create(['phone' => '8801711000002', 'name' => 'B'])->createToken('t')->plainTextToken;

    // Same address, same guest limit of 2: the user limit (5) applies instead, per user.
    $call = fn (string $token) => forgetGuards() ?? viaProxy('127.0.0.1', '198.51.100.30', ['Authorization' => 'Bearer '.$token])->getJson('/api/v1/auth/profile')->status();

    $codes = array_map(fn () => $call($a), range(1, 6));
    expect($codes)->toBe([200, 200, 200, 200, 200, 429]);
    expect($call($b))->toBe(200);
});
