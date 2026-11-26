<?php

namespace App\Modules\Identity\Http\Resources;

use App\Platform\Support\BdPhone;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class CustomerResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->public_id,
            'phone' => BdPhone::local($this->phone),
            'name' => $this->name,
            'email' => $this->email,
            'locale' => $this->locale,
            'phone_verified' => $this->phone_verified_at !== null,
        ];
    }
}
