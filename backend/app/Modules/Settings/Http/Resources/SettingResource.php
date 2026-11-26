<?php

namespace App\Modules\Settings\Http\Resources;

use App\Platform\Money\Money;
use App\Platform\Settings\SettingDefinition;
use App\Platform\Settings\Settings;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @property SettingDefinition $resource */
class SettingResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        $d = $this->resource;

        return [
            'key' => $d->key,
            'group' => $d->group,
            'type' => $d->type,
            'description' => $d->description,
            // Money serialises as {amount: poisha, currency}; PUT takes the integer poisha.
            'value' => Settings::get($d->key),
            'default' => $d->type === 'money' ? Money::fromPoisha($d->default) : $d->default,
        ];
    }
}
