<?php

require_once __DIR__.'/../Shipping/ShippingHelpers.php';

use App\Modules\Geo\Models\Upazila;
use App\Modules\Identity\Models\Customer;
use App\Modules\Identity\Models\CustomerAddress;
use App\Modules\Identity\Models\Staff;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Queue;

function makeCustomer(string $phone, array $attrs = []): Customer
{
    $customer = Customer::create(['phone' => $phone] + array_intersect_key($attrs, array_flip(['name', 'email', 'locale'])));
    if (isset($attrs['status'])) {
        $customer->forceFill(['status' => $attrs['status']])->save();
    }

    return $customer;
}

describe('list', function () {
    it('lists customers newest first with filters and public ids only', function () {
        actingAsStaff('order-manager');
        $a = makeCustomer('8801711000001', ['name' => 'Farhana Akter', 'email' => 'farhana@example.com']);
        $b = makeCustomer('8801822000002', ['name' => 'Rafi Hasan', 'status' => 'blocked']);

        $all = $this->getJson('/api/v1/admin/customers')->assertOk()->assertJsonPath('meta.total', 2);
        expect($all->json('data.0.id'))->toBe($b->public_id)
            ->and($all->json('data.0'))->toMatchArray(['phone' => '01822000002', 'status' => 'blocked', 'name' => 'Rafi Hasan'])
            ->and($all->json('data.0'))->toHaveKeys(['email', 'locale', 'phone_verified', 'last_login_at', 'created_at']);

        $this->getJson('/api/v1/admin/customers?status=blocked')->assertJsonPath('meta.total', 1)->assertJsonPath('data.0.id', $b->public_id);
        $this->getJson('/api/v1/admin/customers?q=farhana')->assertJsonPath('meta.total', 1)->assertJsonPath('data.0.id', $a->public_id);
        $this->getJson('/api/v1/admin/customers?q=01711000001')->assertJsonPath('meta.total', 1)->assertJsonPath('data.0.id', $a->public_id);
        $this->getJson('/api/v1/admin/customers?q=0000')->assertJsonPath('meta.total', 2);
        $this->getJson('/api/v1/admin/customers?q=nobody')->assertJsonPath('meta.total', 0);
        $this->getJson('/api/v1/admin/customers?status=weird')->assertStatus(422);
    });
});

describe('detail and order history', function () {
    it('shows the customer with totals and recent orders, and pages the full history', function () {
        [$variant] = stockedVariants([50], 'custhist');
        [$first, $headers] = confirmedOrder([$variant => 1], '8801711000050');
        $second = placedOrder($headers, [$variant => 2]);
        cancelAsOwner($headers, $second['id'])->assertOk();
        $customer = Customer::where('phone', '8801711000050')->first();
        makeCustomer('8801711000051');   // someone else's orders never appear

        asRole('customer-support');
        $data = $this->getJson("/api/v1/admin/customers/{$customer->public_id}")->assertOk()->json('data');

        $live = (int) round(DB::table('orders')->where('public_id', $first['id'])->value('grand_total') * 100);
        expect($data['id'])->toBe($customer->public_id)
            ->and($data['stats'])->toMatchArray(['orders' => 2, 'cancelled_orders' => 1, 'total_spent' => ['amount' => $live, 'currency' => 'BDT']])
            ->and($data['stats']['last_order_at'])->not->toBeNull()
            ->and(array_column($data['recent_orders'], 'id'))->toBe([$second['id'], $first['id']])
            ->and($data['recent_orders'][1])->toMatchArray(['order_number' => $first['order_number'], 'status' => 'confirmed', 'payment_method' => 'cod'])
            ->and($data['recent_orders'][1]['grand_total']['currency'])->toBe('BDT');

        $this->getJson("/api/v1/admin/customers/{$customer->public_id}/orders?per_page=1")->assertOk()
            ->assertJsonPath('meta.total', 2)->assertJsonPath('data.0.id', $second['id']);
        $this->getJson("/api/v1/admin/customers/{$customer->public_id}/orders?per_page=1&page=2")->assertJsonPath('data.0.id', $first['id']);
    });

    it('shows a customer with no orders', function () {
        actingAsStaff('order-manager');
        $customer = makeCustomer('8801711000060');

        $this->getJson("/api/v1/admin/customers/{$customer->public_id}")->assertOk()
            ->assertJsonPath('data.stats', ['orders' => 0, 'cancelled_orders' => 0, 'total_spent' => ['amount' => 0, 'currency' => 'BDT'], 'last_order_at' => null])
            ->assertJsonPath('data.recent_orders', []);
    });

    it('answers 404 for an unknown, malformed or numeric id', function () {
        actingAsStaff('order-manager');
        $customer = makeCustomer('8801711000061');

        $this->getJson('/api/v1/admin/customers/01JZZZZZZZZZZZZZZZZZZZZZZZ')->assertNotFound();
        $this->getJson('/api/v1/admin/customers/'.$customer->id)->assertNotFound();
    });
});

describe('block and unblock', function () {
    it('blocks with a reason, signs the customer out, refuses their next sign-in, and audits it', function () {
        actingAsStaff('super-admin');
        $customer = makeCustomer('8801711000070', ['name' => 'Fake Buyer']);
        $token = $customer->createToken('web', ['customer'])->plainTextToken;

        $this->postJson("/api/v1/admin/customers/{$customer->public_id}/block", ['reason' => 'Three refused COD parcels'])
            ->assertOk()->assertJsonPath('data.status', 'blocked');

        expect($customer->tokens()->count())->toBe(0);
        $audit = DB::table('audit_logs')->where('action', 'customer.blocked')->sole();
        expect(json_decode($audit->new_values, true))->toEqual(['status' => 'blocked', 'reason' => 'Three refused COD parcels'])
            ->and(json_decode($audit->old_values, true))->toBe(['status' => 'active']);

        Auth::forgetGuards();
        $this->getJson('/api/v1/auth/profile', ['Authorization' => 'Bearer '.$token])->assertUnauthorized();

        config(['platform.otp.fixed_code' => '123456']);
        Queue::fake();
        $this->postJson('/api/v1/auth/send-otp', ['phone' => '01711000070'])->assertOk();
        $this->postJson('/api/v1/auth/verify-otp', ['phone' => '01711000070', 'code' => '123456'])->assertForbidden()->assertJsonPath('code', 'ACCOUNT_UNAVAILABLE');
    });

    it('unblocks, and the customer can sign in again', function () {
        actingAsStaff('super-admin');
        $customer = makeCustomer('8801711000071', ['status' => 'blocked']);

        $this->postJson("/api/v1/admin/customers/{$customer->public_id}/unblock", ['reason' => 'Resolved by phone'])
            ->assertOk()->assertJsonPath('data.status', 'active');

        config(['platform.otp.fixed_code' => '123456']);
        Queue::fake();
        $this->postJson('/api/v1/auth/send-otp', ['phone' => '01711000071'])->assertOk();
        $this->postJson('/api/v1/auth/verify-otp', ['phone' => '01711000071', 'code' => '123456'])->assertOk();
        expect(DB::table('audit_logs')->where('action', 'customer.unblocked')->count())->toBe(1);
    });

    it('is idempotent: blocking twice writes one audit row', function () {
        actingAsStaff('super-admin');
        $customer = makeCustomer('8801711000072');

        $this->postJson("/api/v1/admin/customers/{$customer->public_id}/block")->assertOk();
        $this->postJson("/api/v1/admin/customers/{$customer->public_id}/block")->assertOk()->assertJsonPath('data.status', 'blocked');
        $this->postJson("/api/v1/admin/customers/{$customer->public_id}/unblock")->assertOk();
        $this->postJson("/api/v1/admin/customers/{$customer->public_id}/unblock")->assertOk();

        expect(DB::table('audit_logs')->whereIn('action', ['customer.blocked', 'customer.unblocked'])->count())->toBe(2);
    });

    it('does not touch the customer’s orders', function () {
        [$variant] = stockedVariants([5], 'custblock');
        [$order] = confirmedOrder([$variant => 1], '8801711000073');
        $customer = Customer::where('phone', '8801711000073')->first();

        asRole('admin');
        $this->postJson("/api/v1/admin/customers/{$customer->public_id}/block")->assertOk();

        expect(DB::table('orders')->where('public_id', $order['id'])->value('status'))->toBe('confirmed');
    });

    it('needs customers.manage (view alone is not enough) and refuses a long reason', function () {
        $customer = makeCustomer('8801711000074');

        foreach (['customer-support', 'order-manager', 'delivery-manager'] as $role) {
            actingAsStaff($role);
            $this->postJson("/api/v1/admin/customers/{$customer->public_id}/block")->assertForbidden();
            $this->postJson("/api/v1/admin/customers/{$customer->public_id}/unblock")->assertForbidden();
        }
        expect($customer->fresh()->status)->toBe('active');

        actingAsStaff('admin');
        $this->postJson("/api/v1/admin/customers/{$customer->public_id}/block", ['reason' => str_repeat('x', 501)])->assertStatus(422)->assertJsonValidationErrors(['reason']);
    });
});

describe('permission', function () {
    it('needs customers.view for the list, the detail and the orders', function () {
        $customer = makeCustomer('8801711000080');

        foreach (['product-manager', 'accounts-manager', null] as $role) {
            actingAsStaff($role);
            $this->getJson('/api/v1/admin/customers')->assertForbidden();
            $this->getJson("/api/v1/admin/customers/{$customer->public_id}")->assertForbidden();
            $this->getJson("/api/v1/admin/customers/{$customer->public_id}/orders")->assertForbidden();
        }
    });

    it('needs a staff token', function () {
        $this->getJson('/api/v1/admin/customers')->assertUnauthorized();

        actingAsCustomer();
        $this->getJson('/api/v1/admin/customers')->assertUnauthorized();
    });
});

describe('order totals, sort and addresses', function () {
    it('puts orders_count, total_spent and last_order_at on every customer row and on block and unblock', function () {
        [$v] = stockedVariants([20]);
        [$buyer, $headers] = customerWithToken('8801711000001');
        $first = placedOrder($headers, [$v => 1]);
        $second = placedOrder($headers, [$v => 2]);
        cancelAsOwner($headers, $second['id'])->assertOk();
        $idle = makeCustomer('8801711000002', ['name' => 'No Orders']);
        actingAsStaff('super-admin');

        $rows = collect($this->getJson('/api/v1/admin/customers')->assertOk()->json('data'))->keyBy('id');
        expect($rows[$buyer->public_id])->toMatchArray(['orders_count' => 2, 'total_spent' => $first['grand_total']])
            ->and($rows[$buyer->public_id]['last_order_at'])->not->toBeNull()
            ->and($rows[$idle->public_id])->toMatchArray(['orders_count' => 0, 'total_spent' => ['amount' => 0, 'currency' => 'BDT'], 'last_order_at' => null]);

        $blocked = $this->postJson("/api/v1/admin/customers/{$buyer->public_id}/block", ['reason' => 'Fraud'])->assertOk()->json('data');
        expect($blocked)->toMatchArray(['status' => 'blocked', 'orders_count' => 2, 'total_spent' => $first['grand_total']]);
        expect($this->postJson("/api/v1/admin/customers/{$buyer->public_id}/unblock")->json('data.orders_count'))->toBe(2)
            ->and($this->getJson("/api/v1/admin/customers/{$buyer->public_id}")->json('data'))->toMatchArray(['orders_count' => 2])
            ->and($this->getJson("/api/v1/admin/customers/{$buyer->public_id}")->json('data.stats.orders'))->toBe(2);
    });

    it('sorts customers by a whitelisted column', function () {
        actingAsStaff('super-admin');
        makeCustomer('8801711000001', ['name' => 'Zed']);
        makeCustomer('8801711000002', ['name' => 'Amir']);
        $names = fn (string $qs) => array_column($this->getJson('/api/v1/admin/customers'.$qs)->assertOk()->json('data'), 'name');

        expect($names('?sort=name'))->toBe(['Amir', 'Zed'])->and($names('?sort=-name'))->toBe(['Zed', 'Amir']);
        $this->getJson('/api/v1/admin/customers?sort=email')->assertStatus(422)->assertJsonValidationErrors('sort', 'errors');
    });

    it('sorts staff', function () {
        actingAsStaff('super-admin');
        Staff::create(['name' => 'Aaron', 'email' => 'aaron@example.test', 'password' => 'secret-password']);
        $names = fn (string $qs) => array_column($this->getJson('/api/v1/admin/staff'.$qs)->assertOk()->json('data'), 'name');

        expect($names('?sort=name')[0])->toBe('Aaron')->and($names('?sort=-name')[0])->toBe('Test Staff')
            ->and(array_search('Aaron', $names('?sort=-email'), true))->toBeGreaterThan(array_search('Test Staff', $names('?sort=-email'), true));
        $this->getJson('/api/v1/admin/staff?sort=password')->assertStatus(422);
    });

    it('lists a customer\'s saved addresses for staff with customers.view', function () {
        $customer = makeCustomer('8801711000001', ['name' => 'With Address']);
        $u = Upazila::with('district')->find(upazila());
        CustomerAddress::query()->create([
            'customer_id' => $customer->id, 'label' => 'home', 'recipient_name' => 'With Address', 'phone' => '8801711000001', 'division_id' => $u->district->division_id,
            'district_id' => $u->district_id, 'upazila_id' => $u->id, 'address_line' => 'Road 1, House 2', 'is_default' => true,
        ]);
        actingAsStaff('customer-support');

        $rows = $this->getJson("/api/v1/admin/customers/{$customer->public_id}/addresses")->assertOk()->json('data');
        expect($rows)->toHaveCount(1)->and($rows[0])->toMatchArray(['label' => 'home', 'address_line' => 'Road 1, House 2'])->and($rows[0]['upazila']['name_en'])->toBe('Dhanmondi');

        actingAsStaff('delivery-manager');
        $this->getJson("/api/v1/admin/customers/{$customer->public_id}/addresses")->assertForbidden();
    });
});
