<?php

require_once __DIR__.'/../Shipping/ShippingHelpers.php';

use App\Modules\Identity\Database\Seeders\RolesAndPermissionsSeeder;
use App\Modules\Identity\Models\Staff;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;

/** A staff member holding the given roles and direct permissions, signed in. */
function staffWith(array $roles = [], array $permissions = [], string $email = 'actor@example.test'): Staff
{
    test()->seed(RolesAndPermissionsSeeder::class);
    dropBootstrapAdmin();
    $staff = Staff::create(['name' => 'Actor', 'email' => $email, 'password' => 'secret-password']);
    $staff->assignRole($roles);
    $staff->givePermissionTo($permissions);
    app('auth')->forgetGuards();
    test()->actingAs($staff, 'staff');

    return $staff;
}

/** The seeder creates ADMIN_EMAIL's super admin on an empty staff table; counting tests do not want that extra one. */
function dropBootstrapAdmin(): void
{
    Staff::query()->where('email', config('platform.bootstrap_admin.email'))->forceDelete();
}

function otherStaff(string $role = 'order-manager', string $email = 'other@example.test'): Staff
{
    $staff = Staff::create(['name' => 'Other', 'email' => $email, 'password' => 'secret-password']);
    $staff->assignRole($role);

    return $staff;
}

function staffBody(array $overrides = []): array
{
    return array_replace(['name' => 'Rafi Hasan', 'email' => 'rafi@example.test', 'phone' => '01711223344', 'password' => 'a-long-passphrase', 'roles' => ['order-manager']], $overrides);
}

describe('list and show', function () {
    it('lists staff with roles, searches, filters, and never returns a password', function () {
        actingAsStaff('super-admin');
        dropBootstrapAdmin();
        otherStaff('order-manager', 'one@example.test');
        otherStaff('product-manager', 'two@example.test')->forceFill(['is_active' => false])->save();

        $all = $this->getJson('/api/v1/admin/staff')->assertOk()->assertJsonPath('meta.total', 3);
        expect(json_encode($all->json()))->not->toContain('password');
        $this->getJson('/api/v1/admin/staff?role=product-manager')->assertJsonPath('meta.total', 1)->assertJsonPath('data.0.email', 'two@example.test');
        $this->getJson('/api/v1/admin/staff?is_active=0')->assertJsonPath('meta.total', 1);
        $this->getJson('/api/v1/admin/staff?q=one@')->assertJsonPath('meta.total', 1)->assertJsonPath('data.0.roles', ['order-manager']);

        $id = $all->json('data.0.id');
        $this->getJson("/api/v1/admin/staff/{$id}")->assertOk()->assertJsonStructure(['data' => ['id', 'name', 'email', 'phone', 'is_active', 'roles', 'last_login_at', 'created_at']]);
        $this->getJson('/api/v1/admin/staff/999999')->assertNotFound();
    });

    it('lets an admin (staff.view) read but not write, and a role-less or support staff member nothing', function () {
        actingAsStaff('admin');
        $this->getJson('/api/v1/admin/staff')->assertOk();
        $this->getJson('/api/v1/admin/roles')->assertOk();
        $this->postJson('/api/v1/admin/staff', staffBody())->assertForbidden();
        $this->patchJson('/api/v1/admin/staff/'.otherStaff()->id, ['name' => 'x'])->assertForbidden();

        foreach (['customer-support', null] as $role) {
            actingAsStaff($role);
            $this->getJson('/api/v1/admin/staff')->assertForbidden();
            $this->getJson('/api/v1/admin/roles')->assertForbidden();
        }
    });

    it('lists the roles with their permissions', function () {
        actingAsStaff('super-admin');

        $roles = collect($this->getJson('/api/v1/admin/roles')->assertOk()->json('data'))->keyBy('name');

        expect($roles->keys()->all())->toContain('super-admin', 'admin', 'order-manager')
            ->and($roles['order-manager']['permissions'])->toContain('orders.manage')->not->toContain('catalog.manage')
            ->and($roles['super-admin']['permissions'])->toContain('staff.manage');
    });
});

describe('create', function () {
    it('creates a staff member with roles, hashes the password and audits without it', function () {
        actingAsStaff('super-admin');

        $data = $this->postJson('/api/v1/admin/staff', staffBody())->assertCreated()->json('data');

        $staff = Staff::find($data['id']);
        expect($data)->toMatchArray(['name' => 'Rafi Hasan', 'email' => 'rafi@example.test', 'phone' => '01711223344', 'is_active' => true, 'roles' => ['order-manager']])
            ->and(Hash::check('a-long-passphrase', $staff->password))->toBeTrue()
            ->and($staff->phone)->toBe('8801711223344');

        $audit = DB::table('audit_logs')->where('action', 'staff.created')->first();
        expect($audit->new_values)->not->toContain('passphrase')->and($audit->new_values)->toContain('order-manager');
    });

    it('creates a member without roles', function () {
        actingAsStaff('super-admin');

        $this->postJson('/api/v1/admin/staff', staffBody(['roles' => []]))->assertCreated()->assertJsonPath('data.roles', []);
    });

    it('validates name, email, password strength, unknown roles and a duplicate email', function () {
        actingAsStaff('super-admin');
        $this->postJson('/api/v1/admin/staff', staffBody());

        $this->postJson('/api/v1/admin/staff', [])->assertStatus(422)->assertJsonValidationErrors(['name', 'email', 'password']);
        $this->postJson('/api/v1/admin/staff', staffBody(['password' => 'short']))->assertStatus(422)->assertJsonValidationErrors(['password']);
        $this->postJson('/api/v1/admin/staff', staffBody(['roles' => ['wizard']]))->assertStatus(422)->assertJsonValidationErrors(['roles.0']);
        $this->postJson('/api/v1/admin/staff', staffBody(['phone' => '12345']))->assertStatus(422)->assertJsonValidationErrors(['phone']);
        $this->postJson('/api/v1/admin/staff', staffBody())->assertStatus(422)->assertJsonValidationErrors(['email']);
    });

    it('needs roles.manage to give roles at creation, and a super admin to give super-admin', function () {
        staffWith(permissions: ['staff.manage']);
        $this->postJson('/api/v1/admin/staff', staffBody())->assertForbidden();
        $this->postJson('/api/v1/admin/staff', staffBody(['roles' => []]))->assertCreated();

        staffWith(permissions: ['staff.manage', 'roles.manage'], email: 'mgr@example.test');
        $this->postJson('/api/v1/admin/staff', staffBody(['email' => 'two@example.test']))->assertCreated();
        $this->postJson('/api/v1/admin/staff', staffBody(['email' => 'three@example.test', 'roles' => ['super-admin']]))
            ->assertForbidden()->assertJsonPath('code', 'FORBIDDEN');
        expect(Staff::where('email', 'three@example.test')->exists())->toBeFalse();
    });
});

describe('update', function () {
    it('updates the profile, audits it, and a new password signs the member out everywhere', function () {
        actingAsStaff('super-admin');
        $other = otherStaff();
        $token = $other->createToken('admin', ['staff'])->plainTextToken;

        $this->patchJson("/api/v1/admin/staff/{$other->id}", ['name' => 'Renamed', 'phone' => '01811223344'])
            ->assertOk()->assertJsonPath('data.name', 'Renamed')->assertJsonPath('data.phone', '01811223344');
        expect($other->tokens()->count())->toBe(1);

        $this->patchJson("/api/v1/admin/staff/{$other->id}", ['password' => 'brand-new-passphrase'])->assertOk();
        expect($other->tokens()->count())->toBe(0)->and(Hash::check('brand-new-passphrase', $other->fresh()->password))->toBeTrue()
            ->and(DB::table('audit_logs')->where('action', 'staff.updated')->count())->toBe(2);
        $audit = DB::table('audit_logs')->where('action', 'staff.updated')->latest('id')->first();
        expect($audit->new_values)->toContain('password_changed')->not->toContain('brand-new');

        Auth::forgetGuards();
        $this->getJson('/api/v1/admin/auth/me', ['Authorization' => 'Bearer '.$token])->assertUnauthorized();
    });

    it('refuses a duplicate email but allows keeping one’s own', function () {
        actingAsStaff('super-admin');
        $one = otherStaff('order-manager', 'one@example.test');
        otherStaff('order-manager', 'two@example.test');

        $this->patchJson("/api/v1/admin/staff/{$one->id}", ['email' => 'two@example.test'])->assertStatus(422)->assertJsonValidationErrors(['email']);
        $this->patchJson("/api/v1/admin/staff/{$one->id}", ['email' => 'one@example.test', 'name' => 'Same email'])->assertOk();
    });

    it('does not touch roles or status through the profile endpoint', function () {
        actingAsStaff('super-admin');
        $other = otherStaff();

        $this->patchJson("/api/v1/admin/staff/{$other->id}", ['name' => 'N', 'roles' => ['super-admin'], 'is_active' => false])->assertOk();

        expect($other->fresh()->hasRole('super-admin'))->toBeFalse()->and($other->fresh()->is_active)->toBeTrue();
    });
});

describe('deactivate and activate', function () {
    it('deactivates, revokes tokens, blocks login, then reactivates; both audited', function () {
        actingAsStaff('super-admin');
        $other = otherStaff();
        $token = $other->createToken('admin', ['staff'])->plainTextToken;

        $this->postJson("/api/v1/admin/staff/{$other->id}/deactivate")->assertOk()->assertJsonPath('data.is_active', false);
        expect($other->tokens()->count())->toBe(0);
        Auth::forgetGuards();
        $this->getJson('/api/v1/admin/auth/me', ['Authorization' => 'Bearer '.$token])->assertUnauthorized();
        $this->postJson('/api/v1/admin/auth/login', ['email' => 'other@example.test', 'password' => 'secret-password'])->assertStatus(401);

        asRole('super-admin');
        $this->postJson("/api/v1/admin/staff/{$other->id}/activate")->assertOk()->assertJsonPath('data.is_active', true);
        $this->postJson('/api/v1/admin/auth/login', ['email' => 'other@example.test', 'password' => 'secret-password'])->assertOk();

        expect(DB::table('audit_logs')->whereIn('action', ['staff.deactivated', 'staff.activated'])->count())->toBe(2);
    });

    it('is idempotent and writes no second audit row', function () {
        actingAsStaff('super-admin');
        $other = otherStaff();

        $this->postJson("/api/v1/admin/staff/{$other->id}/deactivate")->assertOk();
        $this->postJson("/api/v1/admin/staff/{$other->id}/deactivate")->assertOk()->assertJsonPath('data.is_active', false);

        expect(DB::table('audit_logs')->where('action', 'staff.deactivated')->count())->toBe(1);
    });

    it('refuses to deactivate yourself', function () {
        $me = staffWith(['super-admin']);
        otherStaff('super-admin', 'second-super@example.test');

        $this->postJson("/api/v1/admin/staff/{$me->id}/deactivate")->assertStatus(409)->assertJsonPath('code', 'CANNOT_CHANGE_OWN_ACCESS');
        expect($me->fresh()->is_active)->toBeTrue();
    });

    it('refuses to deactivate the last active super admin, but not one of two', function () {
        staffWith(permissions: ['staff.manage']);
        $first = otherStaff('super-admin', 'first@example.test');

        $this->postJson("/api/v1/admin/staff/{$first->id}/deactivate")->assertStatus(409)->assertJsonPath('code', 'LAST_SUPER_ADMIN');
        expect($first->fresh()->is_active)->toBeTrue();

        $second = otherStaff('super-admin', 'second@example.test');
        $this->postJson("/api/v1/admin/staff/{$first->id}/deactivate")->assertOk();
        $this->postJson("/api/v1/admin/staff/{$second->id}/deactivate")->assertStatus(409)->assertJsonPath('code', 'LAST_SUPER_ADMIN');
    });

    it('needs staff.manage', function () {
        actingAsStaff('admin');
        $other = otherStaff();

        $this->postJson("/api/v1/admin/staff/{$other->id}/deactivate")->assertForbidden();
        $this->postJson("/api/v1/admin/staff/{$other->id}/activate")->assertForbidden();
        expect($other->fresh()->is_active)->toBeTrue();
    });
});

describe('roles', function () {
    it('replaces a member’s roles and audits the before and after', function () {
        actingAsStaff('super-admin');
        $other = otherStaff();

        $this->putJson("/api/v1/admin/staff/{$other->id}/roles", ['roles' => ['product-manager', 'inventory-manager']])
            ->assertOk()->assertJsonPath('data.roles', ['inventory-manager', 'product-manager']);

        $audit = DB::table('audit_logs')->where('action', 'staff.roles_changed')->sole();
        expect(json_decode($audit->old_values, true))->toBe(['roles' => ['order-manager']])
            ->and(json_decode($audit->new_values, true))->toBe(['roles' => ['inventory-manager', 'product-manager']]);

        $this->putJson("/api/v1/admin/staff/{$other->id}/roles", ['roles' => []])->assertOk()->assertJsonPath('data.roles', []);
        expect($other->fresh()->getAllPermissions())->toHaveCount(0);
    });

    it('writes nothing when the roles do not change', function () {
        actingAsStaff('super-admin');
        $other = otherStaff();

        $this->putJson("/api/v1/admin/staff/{$other->id}/roles", ['roles' => ['order-manager']])->assertOk();

        expect(DB::table('audit_logs')->where('action', 'staff.roles_changed')->count())->toBe(0);
    });

    it('applies the new permissions to the member’s existing token at once', function () {
        actingAsStaff('super-admin');
        $other = otherStaff('product-manager');
        $token = $other->createToken('admin', ['staff'])->plainTextToken;
        $headers = ['Authorization' => 'Bearer '.$token];

        $this->getJson('/api/v1/admin/inventory', $headers)->assertOk();
        $this->putJson("/api/v1/admin/staff/{$other->id}/roles", ['roles' => ['customer-support']])->assertOk();
        Auth::forgetGuards();
        $this->getJson('/api/v1/admin/inventory', $headers)->assertForbidden();
    });

    it('refuses to change your own roles', function () {
        $me = staffWith(['admin'], ['roles.manage']);

        $this->putJson("/api/v1/admin/staff/{$me->id}/roles", ['roles' => ['super-admin']])->assertStatus(409)->assertJsonPath('code', 'CANNOT_CHANGE_OWN_ACCESS');
        expect($me->fresh()->hasRole('super-admin'))->toBeFalse();
    });

    it('lets only a super admin grant or remove super-admin', function () {
        staffWith(permissions: ['roles.manage']);
        $other = otherStaff();
        $boss = otherStaff('super-admin', 'boss@example.test');

        $this->putJson("/api/v1/admin/staff/{$other->id}/roles", ['roles' => ['super-admin']])->assertForbidden();
        $this->putJson("/api/v1/admin/staff/{$boss->id}/roles", ['roles' => ['admin']])->assertForbidden();
        expect($other->fresh()->hasRole('super-admin'))->toBeFalse()->and($boss->fresh()->hasRole('super-admin'))->toBeTrue();

        actingAsStaff('super-admin');
        $this->putJson("/api/v1/admin/staff/{$other->id}/roles", ['roles' => ['super-admin']])->assertOk();
        $this->putJson("/api/v1/admin/staff/{$other->id}/roles", ['roles' => ['order-manager']])->assertOk();
    });

    it('validates the role names and requires roles.manage', function () {
        actingAsStaff('super-admin');
        $other = otherStaff();

        $this->putJson("/api/v1/admin/staff/{$other->id}/roles", ['roles' => ['wizard']])->assertStatus(422)->assertJsonValidationErrors(['roles.0']);
        $this->putJson("/api/v1/admin/staff/{$other->id}/roles", [])->assertStatus(422)->assertJsonValidationErrors(['roles']);

        staffWith(permissions: ['staff.manage'], email: 'only-staff@example.test');
        $this->putJson("/api/v1/admin/staff/{$other->id}/roles", ['roles' => ['admin']])->assertForbidden();
    });

    it('keeps the last super admin: the only super admin cannot be demoted by anyone', function () {
        // a super admin can only be demoted by another super admin, who is then still there: the last one is never reachable
        $me = staffWith(['super-admin']);
        $second = otherStaff('super-admin', 'second@example.test');

        $this->putJson("/api/v1/admin/staff/{$second->id}/roles", ['roles' => ['admin']])->assertOk();
        $this->putJson("/api/v1/admin/staff/{$me->id}/roles", ['roles' => ['admin']])->assertStatus(409);
        expect(Staff::role('super-admin', 'staff')->where('is_active', true)->count())->toBe(1);
    });
});

it('needs a staff token', function () {
    $this->getJson('/api/v1/admin/staff')->assertUnauthorized();
});
