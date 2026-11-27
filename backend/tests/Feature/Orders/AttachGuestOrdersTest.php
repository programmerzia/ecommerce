<?php

require_once __DIR__.'/OrderHelpers.php';

use App\Modules\Identity\Models\Customer;
use App\Platform\Sms\SendSmsJob;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Queue;

/*
| ORD-09: orders placed as a guest with a phone join the account that verifies that phone.
*/

function signInWithOtp(string $phone): void
{
    config(['platform.otp.fixed_code' => '123456']);
    Queue::fake([SendSmsJob::class]);
    test()->postJson('/api/v1/auth/send-otp', ['phone' => $phone])->assertOk();
    test()->postJson('/api/v1/auth/verify-otp', ['phone' => $phone, 'code' => '123456'])->assertOk();
}

it('links guest orders with the same phone to the customer after OTP verification', function () {
    [$a] = stockedVariants([20]);
    $mine = placedOrder(asGuest('a'), [$a => 1], ['customer' => ['phone' => '01822334455']]);
    $mineToo = placedOrder(asGuest('b'), [$a => 1], ['customer' => ['phone' => '+8801822334455']]);
    $others = placedOrder(asGuest('c'), [$a => 1], ['customer' => ['phone' => '01933445566']]);
    expect(DB::table('orders')->whereNotNull('customer_id')->count())->toBe(0);

    signInWithOtp('01822334455');

    $customer = Customer::where('phone', '8801822334455')->sole();
    expect(DB::table('orders')->whereIn('public_id', [$mine['id'], $mineToo['id']])->pluck('customer_id')->unique()->all())->toBe([$customer->id])
        ->and(DB::table('orders')->where('public_id', $others['id'])->value('customer_id'))->toBeNull()
        ->and(DB::table('audit_logs')->where('action', 'orders.guest_orders_attached')->count())->toBe(1);

    // They show in the customer's own list, and signing in again changes nothing.
    $token = $customer->createToken('t')->plainTextToken;
    expect(cartCall('GET', '/orders', ['Authorization' => 'Bearer '.$token])->assertOk()->json('meta.total'))->toBe(2);
    signInWithOtp('01822334455');
    expect(DB::table('audit_logs')->where('action', 'orders.guest_orders_attached')->count())->toBe(1);
});

it('never takes an order from another customer', function () {
    [$a] = stockedVariants([20]);
    [$owner, $headers] = customerWithToken('8801711000001');
    $order = placedOrder($headers, [$a => 1]);
    DB::table('orders')->where('public_id', $order['id'])->update(['customer_phone' => '8801822334455']);   // a different phone on the order

    signInWithOtp('01822334455');

    expect(DB::table('orders')->where('public_id', $order['id'])->value('customer_id'))->toBe($owner->id);
});
