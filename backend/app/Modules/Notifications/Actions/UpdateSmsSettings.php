<?php

namespace App\Modules\Notifications\Actions;

use App\Platform\Audit\Audit;
use App\Platform\Sms\SmsConfig;
use App\Platform\Sms\SmsSetting;
use Illuminate\Support\Facades\DB;

class UpdateSmsSettings
{
    /**
     * Saves the SMS configuration. A blank `api_token` keeps the stored one; `clear_token` removes it. The audit row
     * never holds the token: it records `token_changed` only.
     *
     * @param  array<string, mixed>  $input  validated by UpdateSmsSettingsRequest
     */
    public function handle(array $input): SmsSetting
    {
        return DB::transaction(function () use ($input) {
            $current = SmsConfig::current();
            $row = SmsSetting::query()->find(1);
            $before = $this->audited($current, false);

            $values = [
                'driver' => $input['driver'] ?? $current->driver,
                'base_url' => (string) ($input['base_url'] ?? $current->baseUrl),
                'sender_id' => (string) ($input['sender_id'] ?? $current->senderId),
                'sid' => (string) ($input['sid'] ?? $current->sid),
                'sending_enabled' => (bool) ($input['sending_enabled'] ?? $current->sendingEnabled),
                'daily_limit' => (int) ($input['daily_limit'] ?? $current->dailyLimit),
            ];

            $tokenChanged = false;
            $token = trim((string) ($input['api_token'] ?? ''));
            if (! empty($input['clear_token'])) {
                $values['api_token'] = null;
                $tokenChanged = $current->apiToken !== null;
            } elseif ($token !== '') {
                $values['api_token'] = SmsConfig::encrypt($token);
                $tokenChanged = $token !== $current->apiToken;
            } elseif ($row === null && $current->apiToken !== null) {
                $values['api_token'] = SmsConfig::encrypt($current->apiToken); // first save keeps the env token
            }

            $row = SmsSetting::query()->updateOrCreate(['id' => 1], $values);

            $after = $this->audited(SmsConfig::current(), $tokenChanged);
            Audit::record('sms_settings.updated', null, $before, $after);

            return $row;
        });
    }

    /** @return array<string, mixed> */
    private function audited(SmsConfig $c, bool $tokenChanged): array
    {
        return [
            'driver' => $c->driver, 'base_url' => $c->baseUrl, 'sender_id' => $c->senderId, 'sid' => $c->sid,
            'sending_enabled' => $c->sendingEnabled, 'daily_limit' => $c->dailyLimit, 'token_changed' => $tokenChanged,
        ];
    }
}
