<?php

namespace App\Modules\Identity\Actions;

use App\Modules\Identity\Models\Staff;
use App\Platform\Audit\Audit;
use Illuminate\Support\Facades\DB;

class UpdateStaff
{
    /**
     * Name, email, phone and password. A password change signs the member out everywhere (their tokens are revoked);
     * the audit row says the password changed, never what it is.
     *
     * @param  array<string, mixed>  $data  validated by UpdateStaffRequest
     */
    public function handle(Staff $actor, Staff $staff, array $data): Staff
    {
        return DB::transaction(function () use ($actor, $staff, $data) {
            $staff = Staff::query()->lockForUpdate()->findOrFail($staff->id);
            $before = $staff->only(['name', 'email', 'phone']);

            $staff->fill($data)->save();

            $passwordChanged = isset($data['password']);
            if ($passwordChanged) {
                $staff->tokens()->delete();
            }

            Audit::record('staff.updated', $staff, $before, $staff->only(['name', 'email', 'phone']) + ['password_changed' => $passwordChanged], $actor);

            return $staff;
        });
    }
}
