<?php

namespace App\Modules\Identity\Support;

use App\Modules\Identity\Models\Staff;
use App\Platform\Http\ApiException;
use Illuminate\Database\Eloquent\Model;

/**
 * The rules that keep the shop administrable (FND-05). Call inside the transaction that makes the change, after
 * locking: `lockSuperAdmins()` serialises two admins removing each other's access at the same moment.
 */
final class SuperAdminGuard
{
    /** Only a super-admin may grant or take away the super-admin role. */
    public static function ensureMayChangeSuperAdmin(Staff $actor): void
    {
        if (! $actor->hasRole(Permissions::SUPER_ADMIN)) {
            throw new ApiException('FORBIDDEN', __('Only a super admin can grant or remove the super admin role.'), 403);
        }
    }

    /** Locks every active super-admin row until the transaction ends. */
    public static function lockSuperAdmins(): void
    {
        Staff::query()->where('is_active', true)->role(Permissions::SUPER_ADMIN, 'staff')->lockForUpdate()->pluck('staff.id');
    }

    /** True when `$staff` is the only active super-admin. */
    public static function isLastActiveSuperAdmin(Staff $staff): bool
    {
        if (! $staff->is_active || ! $staff->hasRole(Permissions::SUPER_ADMIN)) {
            return false;
        }

        return ! Staff::query()->where('is_active', true)->whereKeyNot($staff->id)->role(Permissions::SUPER_ADMIN, 'staff')->exists();
    }

    /** @throws ApiException LAST_SUPER_ADMIN (409) */
    public static function ensureNotLast(Staff $staff): void
    {
        if (self::isLastActiveSuperAdmin($staff)) {
            throw new ApiException('LAST_SUPER_ADMIN', __('This is the last active super admin. Make someone else a super admin first.'), 409);
        }
    }

    /** @throws ApiException CANNOT_CHANGE_OWN_ACCESS (409) */
    public static function ensureNotSelf(Staff $actor, Model $target): void
    {
        if ($actor->is($target)) {
            throw new ApiException('CANNOT_CHANGE_OWN_ACCESS', __('You cannot change your own roles or deactivate yourself. Ask another admin.'), 409);
        }
    }
}
