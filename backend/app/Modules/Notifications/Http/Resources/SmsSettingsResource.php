<?php

namespace App\Modules\Notifications\Http\Resources;

use App\Platform\Sms\SmsConfig;
use App\Platform\Sms\SmsManager;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @property SmsConfig $resource  The token is never part of the output, only whether one is stored. */
class SmsSettingsResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        $c = $this->resource;

        return [
            'driver' => $c->driver,
            'drivers' => SmsConfig::DRIVERS,
            'base_url' => $c->baseUrl,
            'sender_id' => $c->senderId,
            'sid' => $c->sid,
            'has_token' => $c->apiToken !== null,
            'sending_enabled' => $c->sendingEnabled,
            'daily_limit' => $c->dailyLimit,
            'sent_today' => SmsManager::sentToday(),
        ];
    }
}
