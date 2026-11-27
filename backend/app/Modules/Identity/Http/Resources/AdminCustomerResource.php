<?php

namespace App\Modules\Identity\Http\Resources;

use App\Platform\Support\BdPhone;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** A customer as staff see them (list row and detail head). Addressed by public id. */
class AdminCustomerResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->public_id,
            'name' => $this->name,
            'phone' => BdPhone::local($this->phone),
            'email' => $this->email,
            'locale' => $this->locale,
            'status' => $this->status,
            'phone_verified' => $this->phone_verified_at !== null,
            'last_login_at' => $this->last_login_at?->toIso8601String(),
            'created_at' => $this->created_at?->toIso8601String(),
        ];
    }
}
