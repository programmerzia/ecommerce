<?php

require_once __DIR__.'/OrderHelpers.php';

use App\Modules\Identity\Models\Customer;
use App\Platform\Sms\SendSmsJob;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Queue;

/*
| ORD-09 gap: an order that already belongs to one customer is never re-assigned when another customer verifies
| the same phone. (Same-phone linking, different-phone and other-customer cases are in AttachGuestOrdersTest.php.)
*/

it('never re-assigns an order already owned by a customer, even when another customer verifies its phone', function () {
    [$a] = stockedVariants([20]);
    [$alice, $aliceH] = customerWithToken('8801711000001');
    $order = placedOrder($aliceH, [$a => 1], ['customer' => ['phone' => '01822334455']]);
    expect(DB::table('orders')->value('customer_id'))->toBe($alice->id);

    config(['platform.otp.fixed_code' => '123456']);
    Queue::fake([SendSmsJob::class]);
    $this->postJson('/api/v1/auth/send-otp', ['phone' => '01822334455'])->assertOk();
    $this->postJson('/api/v1/auth/verify-otp', ['phone' => '01822334455', 'code' => '123456'])->assertOk();

    $bob = Customer::where('phone', '8801822334455')->sole();
    expect(DB::table('orders')->where('public_id', $order['id'])->value('customer_id'))->toBe($alice->id)
        ->and(DB::table('audit_logs')->where('action', 'orders.guest_orders_attached')->count())->toBe(0);

    expect(cartCall('GET', '/orders', ['Authorization' => 'Bearer '.$bob->createToken('t')->plainTextToken])->json('meta.total'))->toBe(0);
});
