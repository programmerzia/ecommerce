<?php

namespace App\Modules\Identity\Http\Resources;

use App\Modules\Identity\Support\Permissions;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class StaffResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        $roles = $this->getRoleNames();

        return [
            'id' => $this->id,
            'name' => $this->name,
            'email' => $this->email,
            'roles' => $roles,
            // The admin UI hides menus and buttons from this list. The API still enforces every check.
            'permissions' => $roles->contains(Permissions::SUPER_ADMIN)
                ? Permissions::ALL
                : $this->getAllPermissions()->pluck('name')->sort()->values(),
        ];
    }
}
