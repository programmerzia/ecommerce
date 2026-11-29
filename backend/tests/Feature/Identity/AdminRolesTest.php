<?php

use App\Modules\Identity\Models\Staff;
use App\Modules\Identity\Support\Permissions;
use Illuminate\Support\Facades\DB;
use Spatie\Permission\Models\Role;

/* Role editor: GET /admin/permissions, POST/PUT/DELETE /admin/roles. */

/** A staff member whose only role is `$role`. */
function staffHolding(string $role, string $email): Staff
{
    $staff = Staff::create(['name' => 'Holder', 'email' => $email, 'password' => 'secret-password']);
    $staff->assignRole($role);

    return $staff;
}

describe('permissions', function () {
    it('lists every permission grouped by area with English and Bangla labels', function () {
        actingAsStaff('super-admin');

        $groups = $this->getJson('/api/v1/admin/permissions')->assertOk()->json('data');
        $all = collect($groups)->flatMap(fn ($g) => collect($g['permissions'])->pluck('name'))->all();

        expect($all)->toEqualCanonicalizing(Permissions::ALL)
            ->and($groups[0])->toHaveKeys(['module', 'label_en', 'label_bn', 'permissions'])
            ->and(collect($groups)->firstWhere('module', 'catalog'))->toMatchArray(['label_en' => 'Catalog', 'label_bn' => 'ক্যাটালগ'])
            ->and(collect($groups)->firstWhere('module', 'catalog')['permissions'][0])->toMatchArray(['name' => 'catalog.view', 'label_en' => 'View products and categories']);
    });

    it('is open to staff.view and closed to others', function () {
        actingAsStaff('order-manager');
        $this->getJson('/api/v1/admin/permissions')->assertForbidden();
        actingAsStaff('admin');
        $this->getJson('/api/v1/admin/permissions')->assertOk();
    });
});

describe('create', function () {
    it('creates a role with permissions, lists it with its counts and audits it', function () {
        actingAsStaff('super-admin');

        $role = $this->postJson('/api/v1/admin/roles', ['name' => 'content-editor', 'permissions' => ['media.upload', 'cms.manage']])->assertCreated()->json('data');

        expect($role)->toMatchArray(['name' => 'content-editor', 'is_built_in' => false, 'staff_count' => 0, 'permissions' => ['cms.manage', 'media.upload']])
            ->and(DB::table('audit_logs')->where('action', 'role.created')->count())->toBe(1);
        $row = collect($this->getJson('/api/v1/admin/roles')->json('data'))->firstWhere('name', 'content-editor');
        expect($row['permissions'])->toBe(['cms.manage', 'media.upload'])->and(collect($this->getJson('/api/v1/admin/roles')->json('data'))->firstWhere('name', 'admin')['is_built_in'])->toBeTrue();
    });

    it('validates the name, the permission names and uniqueness', function (array $body, string $field) {
        actingAsStaff('super-admin');
        $this->postJson('/api/v1/admin/roles', ['name' => 'taken-role', 'permissions' => []])->assertCreated();

        $this->postJson('/api/v1/admin/roles', $body)->assertStatus(422)->assertJsonPath('code', 'VALIDATION_FAILED')->assertJsonValidationErrors($field, 'errors');
    })->with([
        'duplicate' => [['name' => 'taken-role', 'permissions' => []], 'name'],
        'built in name' => [['name' => 'admin', 'permissions' => []], 'name'],
        'super admin' => [['name' => 'super-admin', 'permissions' => []], 'name'],
        'spaces' => [['name' => 'Content Editor', 'permissions' => []], 'name'],
        'unknown permission' => [['name' => 'ok-role', 'permissions' => ['everything.all']], 'permissions.0'],
        'no list' => [['name' => 'ok-role'], 'permissions'],
    ]);

    it('needs roles.manage', function () {
        actingAsStaff('admin');   // sees staff, cannot manage roles
        $this->postJson('/api/v1/admin/roles', ['name' => 'x-role', 'permissions' => []])->assertForbidden();
    });

    it('never lets a staff member hand out a permission they do not hold', function () {
        $super = actingAsStaff('super-admin');
        $manager = $this->postJson('/api/v1/admin/roles', ['name' => 'role-manager', 'permissions' => ['roles.manage', 'staff.view', 'cms.manage']])->assertCreated();
        $holder = staffHolding('role-manager', 'rm@example.test');
        $this->actingAs($holder, 'staff');

        $this->postJson('/api/v1/admin/roles', ['name' => 'sneaky', 'permissions' => ['cms.manage', 'orders.cancel']])->assertForbidden()->assertJsonPath('errors.permission', 'orders.cancel');
        expect(Role::query()->where('name', 'sneaky')->exists())->toBeFalse();
        $this->postJson('/api/v1/admin/roles', ['name' => 'fine', 'permissions' => ['cms.manage', 'staff.view']])->assertCreated();
    });
});

describe('update', function () {
    it('replaces the name and the permissions', function () {
        actingAsStaff('super-admin');
        $id = $this->postJson('/api/v1/admin/roles', ['name' => 'packer', 'permissions' => ['orders.view']])->json('data.id');

        $role = $this->putJson("/api/v1/admin/roles/{$id}", ['name' => 'packer-lead', 'permissions' => ['orders.view', 'shipments.view']])->assertOk()->json('data');

        expect($role)->toMatchArray(['id' => $id, 'name' => 'packer-lead', 'permissions' => ['orders.view', 'shipments.view']])
            ->and(DB::table('audit_logs')->where('action', 'role.updated')->count())->toBe(1);
        $this->putJson("/api/v1/admin/roles/{$id}", ['name' => 'packer-lead', 'permissions' => []])->assertOk()->assertJsonPath('data.permissions', []);
    });

    it('changes what staff holding the role can do at once', function () {
        actingAsStaff('super-admin');
        $id = $this->postJson('/api/v1/admin/roles', ['name' => 'viewer', 'permissions' => ['orders.view']])->json('data.id');
        $holder = staffHolding('viewer', 'v@example.test');

        $this->actingAs($holder, 'staff');
        $this->getJson('/api/v1/admin/shipments')->assertForbidden();
        $this->actingAs(Staff::query()->where('email', 'super-admin@example.test')->first(), 'staff');
        $this->putJson("/api/v1/admin/roles/{$id}", ['name' => 'viewer', 'permissions' => ['orders.view', 'shipments.view']])->assertOk();
        $this->actingAs($holder->fresh(), 'staff');
        $this->getJson('/api/v1/admin/shipments')->assertOk();
    });

    it('keeps the built-in roles named, the super admin untouched and your own role out of reach', function () {
        $super = actingAsStaff('super-admin');
        $adminId = Role::findByName('admin', 'staff')->id;
        $this->putJson("/api/v1/admin/roles/{$adminId}", ['name' => 'boss', 'permissions' => []])->assertStatus(409)->assertJsonPath('code', 'ROLE_PROTECTED');
        $this->putJson("/api/v1/admin/roles/{$adminId}", ['name' => 'admin', 'permissions' => ['catalog.view']])->assertOk();   // permissions of a built-in role can change
        $superId = Role::findByName('super-admin', 'staff')->id;
        $this->putJson("/api/v1/admin/roles/{$superId}", ['name' => 'super-admin', 'permissions' => []])->assertStatus(422);   // the name is reserved
        $this->putJson("/api/v1/admin/roles/{$superId}", ['name' => 'owner', 'permissions' => []])->assertStatus(409)->assertJsonPath('code', 'ROLE_PROTECTED');

        $this->postJson('/api/v1/admin/roles', ['name' => 'role-editor', 'permissions' => ['roles.manage', 'cms.manage']])->assertCreated();
        $editor = staffHolding('role-editor', 'ed@example.test');
        $this->actingAs($editor, 'staff');
        $own = Role::findByName('role-editor', 'staff')->id;
        $this->putJson("/api/v1/admin/roles/{$own}", ['name' => 'role-editor', 'permissions' => ['roles.manage', 'cms.manage', 'staff.view']])->assertForbidden();
    });

    it('answers 404 for an unknown role', function () {
        actingAsStaff('super-admin');
        $this->putJson('/api/v1/admin/roles/99999', ['name' => 'x-role', 'permissions' => []])->assertNotFound();
    });
});

describe('delete', function () {
    it('deletes an unused role', function () {
        actingAsStaff('super-admin');
        $id = $this->postJson('/api/v1/admin/roles', ['name' => 'temp-role', 'permissions' => ['orders.view']])->json('data.id');

        $this->deleteJson("/api/v1/admin/roles/{$id}")->assertOk();

        expect(Role::query()->whereKey($id)->exists())->toBeFalse()->and(DB::table('audit_logs')->where('action', 'role.deleted')->count())->toBe(1);
    });

    it('refuses while staff hold the role, and for the built-in admin and super admin roles', function () {
        actingAsStaff('super-admin');
        $id = $this->postJson('/api/v1/admin/roles', ['name' => 'busy-role', 'permissions' => []])->json('data.id');
        staffHolding('busy-role', 'busy@example.test');

        $this->deleteJson("/api/v1/admin/roles/{$id}")->assertStatus(409)->assertJsonPath('code', 'ROLE_IN_USE')->assertJsonPath('errors.staff_count', 1);
        $this->deleteJson('/api/v1/admin/roles/'.Role::findByName('admin', 'staff')->id)->assertStatus(409)->assertJsonPath('code', 'ROLE_PROTECTED');
        $this->deleteJson('/api/v1/admin/roles/'.Role::findByName('super-admin', 'staff')->id)->assertStatus(409)->assertJsonPath('code', 'ROLE_PROTECTED');
        expect(Role::query()->whereKey($id)->exists())->toBeTrue();
    });

    it('needs roles.manage', function () {
        actingAsStaff('admin');
        $this->deleteJson('/api/v1/admin/roles/'.Role::findByName('inventory-manager', 'staff')->id)->assertForbidden();
    });
});
