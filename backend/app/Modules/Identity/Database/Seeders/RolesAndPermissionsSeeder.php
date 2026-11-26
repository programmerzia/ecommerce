<?php

namespace App\Modules\Identity\Database\Seeders;

use App\Modules\Identity\Models\Staff;
use App\Modules\Identity\Support\Permissions;
use Illuminate\Database\Seeder;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\Models\Role;
use Spatie\Permission\PermissionRegistrar;

class RolesAndPermissionsSeeder extends Seeder
{
    public function run(): void
    {
        app(PermissionRegistrar::class)->forgetCachedPermissions();

        foreach (Permissions::ALL as $name) {
            Permission::findOrCreate($name, 'staff');
        }

        Role::findOrCreate(Permissions::SUPER_ADMIN, 'staff');

        foreach (Permissions::ROLES as $role => $permissions) {
            // givePermissionTo adds; it never revokes what an admin granted in the UI.
            Role::findOrCreate($role, 'staff')->givePermissionTo($permissions);
        }

        $this->bootstrapSuperAdmin();
    }

    /**
     * Creates the first super admin from ADMIN_EMAIL / ADMIN_PASSWORD when no
     * staff exist yet. Set both in .env for the first deploy, then remove them.
     */
    private function bootstrapSuperAdmin(): void
    {
        $email = config('platform.bootstrap_admin.email');
        $password = config('platform.bootstrap_admin.password');

        if (! $email || ! $password || Staff::query()->exists()) {
            return;
        }

        Staff::create(['name' => 'Super Admin', 'email' => $email, 'password' => $password])
            ->assignRole(Permissions::SUPER_ADMIN);
    }
}
