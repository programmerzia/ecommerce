<?php

namespace App\Modules\Notifications\Actions;

use App\Modules\Notifications\Models\NotificationTemplate;
use App\Platform\Audit\Audit;
use Illuminate\Support\Facades\DB;

class UpdateNotificationTemplate
{
    /** @param  array{body_en?: string, body_bn?: string, is_active?: bool}  $input */
    public function handle(NotificationTemplate $template, array $input): NotificationTemplate
    {
        return DB::transaction(function () use ($template, $input) {
            $before = $template->only(['body_en', 'body_bn', 'is_active']);

            $template->fill($input)->save();

            Audit::record('notification_template.updated', $template, $before, $template->only(['body_en', 'body_bn', 'is_active']));

            return $template;
        });
    }
}
