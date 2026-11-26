<?php

namespace App\Modules\Identity\Models;

use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Laravel\Sanctum\HasApiTokens;
use Spatie\Permission\Traits\HasRoles;

/**
 * Back-office user. Roles and permissions come from spatie/laravel-permission
 * under the `staff` guard; the catalogue lives in Support\Permissions.
 */
class Staff extends Authenticatable
{
    use HasApiTokens, HasRoles, SoftDeletes;

    protected $table = 'staff';

    /** Guard used by spatie/laravel-permission for this model. */
    protected $guard_name = 'staff';

    protected $fillable = ['name', 'email', 'phone', 'password', 'is_active'];

    protected $hidden = ['password'];

    protected function casts(): array
    {
        return [
            'is_active' => 'boolean',
            'last_login_at' => 'datetime',
            'password' => 'hashed',
        ];
    }
}
