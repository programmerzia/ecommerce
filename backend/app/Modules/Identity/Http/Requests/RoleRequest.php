<?php

namespace App\Modules\Identity\Http\Requests;

use App\Modules\Identity\Support\Permissions;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Spatie\Permission\Models\Role;

/** POST /admin/roles and PUT /admin/roles/{role}: a name and the full list of permissions. */
class RoleRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()->can('roles.manage');
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        /** @var Role|null $role */
        $role = $this->route('role');

        return [
            'name' => ['required', 'string', 'min:2', 'max:40', 'regex:/^[a-z0-9]+(-[a-z0-9]+)*$/', 'not_in:'.Permissions::SUPER_ADMIN,
                Rule::unique('roles', 'name')->where('guard_name', 'staff')->ignore($role?->id)],
            'permissions' => ['present', 'array', 'max:100'],
            'permissions.*' => ['string', Rule::in(Permissions::ALL), 'distinct'],
        ];
    }
}
