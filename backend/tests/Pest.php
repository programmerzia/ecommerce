<?php

use App\Modules\Identity\Database\Seeders\RolesAndPermissionsSeeder;
use App\Modules\Identity\Models\Customer;
use App\Modules\Identity\Models\Staff;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

pest()->extend(TestCase::class)->use(RefreshDatabase::class)->in('Feature');

/*
| Shared helpers. Use these instead of hand-building users in each test.
*/

/** Acts as a signed-in customer and returns the model. */
function actingAsCustomer(array $attributes = []): Customer
{
    $customer = Customer::create($attributes + ['phone' => '8801711223344', 'name' => 'Test Customer']);
    test()->actingAs($customer, 'customer');

    return $customer;
}

/**
 * Acts as a staff member holding the given role (seeds roles on first use).
 * Pass null for a staff member with no role, to test that a route refuses them.
 */
function actingAsStaff(?string $role = 'super-admin'): Staff
{
    test()->seed(RolesAndPermissionsSeeder::class);

    $staff = Staff::create(['name' => 'Test Staff', 'email' => ($role ?? 'no-role').'@example.test', 'password' => 'secret-password']);

    if ($role !== null) {
        $staff->assignRole($role);
    }

    test()->actingAs($staff, 'staff');

    return $staff;
}
