<?php

use App\Modules\Identity\Database\Seeders\RolesAndPermissionsSeeder;
use App\Modules\Identity\Models\Customer;
use App\Modules\Identity\Models\Staff;
use App\Platform\Audit\AuditLog;

it('signs staff in with email and password and returns roles and permissions', function () {
    $this->seed(RolesAndPermissionsSeeder::class);
    Staff::create(['name' => 'Shakil', 'email' => 'shakil@example.test', 'password' => 'correct-horse'])->assignRole('order-manager');

    $login = $this->postJson('/api/v1/admin/auth/login', ['email' => 'shakil@example.test', 'password' => 'correct-horse'])
        ->assertOk()
        ->assertJsonPath('data.staff.roles.0', 'order-manager');

    expect($login->json('data.staff.permissions'))->toContain('orders.manage')->not->toContain('catalog.manage')
        ->and(AuditLog::where('action', 'staff.logged_in')->count())->toBe(1);

    $this->getJson('/api/v1/admin/auth/me', ['Authorization' => 'Bearer '.$login->json('data.token')])
        ->assertOk()->assertJsonPath('data.email', 'shakil@example.test');
});

it('gives the same answer for a wrong password, an unknown email and a disabled account', function () {
    Staff::create(['name' => 'Off', 'email' => 'off@example.test', 'password' => 'correct-horse', 'is_active' => false]);

    foreach ([['off@example.test', 'correct-horse'], ['off@example.test', 'nope'], ['ghost@example.test', 'nope']] as [$email, $password]) {
        $this->postJson('/api/v1/admin/auth/login', compact('email', 'password'))
            ->assertStatus(401)->assertJsonPath('code', 'INVALID_CREDENTIALS');
    }
});

it('locks staff login after five failed attempts', function () {
    foreach (range(1, 5) as $i) {
        $this->postJson('/api/v1/admin/auth/login', ['email' => 'a@example.test', 'password' => 'x'])->assertStatus(401);
    }

    $this->postJson('/api/v1/admin/auth/login', ['email' => 'a@example.test', 'password' => 'x'])->assertStatus(429);
});

it('keeps customer tokens out of the admin API and staff tokens out of the customer API', function () {
    $this->seed(RolesAndPermissionsSeeder::class);

    $customerToken = Customer::create(['phone' => '8801711223344'])->createToken('web')->plainTextToken;
    $staffToken = Staff::create(['name' => 'S', 'email' => 's@example.test', 'password' => 'secret-password'])->createToken('admin')->plainTextToken;

    $this->getJson('/api/v1/admin/auth/me', ['Authorization' => 'Bearer '.$customerToken])->assertStatus(401);
    $this->getJson('/api/v1/auth/profile', ['Authorization' => 'Bearer '.$staffToken])->assertStatus(401);
});

it('enforces permissions on admin routes', function () {
    actingAsStaff('customer-support');
    $this->getJson('/api/v1/admin/audit-logs')->assertStatus(403)->assertJsonPath('code', 'FORBIDDEN');
});

it('lets permitted roles and the super admin through', function (string $role) {
    actingAsStaff($role);
    $this->getJson('/api/v1/admin/audit-logs')->assertOk()->assertJsonStructure(['data', 'meta' => ['current_page', 'per_page', 'total', 'last_page']]);
})->with(['admin', 'super-admin']);
