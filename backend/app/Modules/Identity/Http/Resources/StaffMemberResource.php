<?php

namespace App\Modules\Identity\Http\Resources;

use App\Platform\Support\BdPhone;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** A staff member in the admin staff screens. Never carries the password hash. Load `roles` first. */
class StaffMemberResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'name' => $this->name,
            'email' => $this->email,
            'phone' => $this->phone === null ? null : BdPhone::local($this->phone),
            'is_active' => $this->is_active,
            'roles' => $this->roles->pluck('name')->sort()->values(),
            'last_login_at' => $this->last_login_at?->toIso8601String(),
            'created_at' => $this->created_at?->toIso8601String(),
        ];
    }
}
