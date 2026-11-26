<?php

use App\Modules\Identity\Models\Customer;
use Illuminate\Support\Facades\DB;
use Illuminate\Testing\TestResponse;

/** A valid guest token (32+ url-safe chars), different for each seed. */
function guestToken(string $seed = 'a'): string
{
    return str_pad('guest-'.$seed, 40, '0');
}

/** Headers for a guest. */
function asGuest(string $seed = 'a'): array
{
    return ['X-Guest-Token' => guestToken($seed)];
}

/** Creates a customer and returns [customer, headers] with a real Sanctum token (never actingAs, so guest and customer calls can mix in one test). */
function customerWithToken(string $phone = '8801711223344'): array
{
    $customer = Customer::create(['phone' => $phone, 'name' => 'Cart Customer']);

    return [$customer, ['Authorization' => 'Bearer '.$customer->createToken('test')->plainTextToken]];
}

/** The auth guard caches the resolved user for the life of the app; forget it between calls of different owners. */
function cartCall(string $method, string $uri, array $headers = [], array $data = []): TestResponse
{
    app('auth')->forgetGuards();

    return test()->json($method, '/api/v1'.$uri, $data, $headers);
}

function setSellingPrice(int $variantId, string $decimal): void
{
    DB::table('product_variants')->where('id', $variantId)->update(['selling_price' => $decimal]);
}
