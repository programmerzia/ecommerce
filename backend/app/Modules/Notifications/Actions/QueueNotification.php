<?php

namespace App\Modules\Notifications\Actions;

use App\Modules\Identity\Contracts\CustomerLocales;
use App\Modules\Notifications\Contracts\Notify;
use App\Modules\Notifications\Jobs\SendNotificationJob;
use App\Modules\Notifications\Models\NotificationLog;
use App\Modules\Notifications\Models\NotificationTemplate;
use App\Modules\Notifications\Support\TemplateRenderer;
use App\Platform\Settings\Settings;
use Illuminate\Database\UniqueConstraintViolationException;

class QueueNotification implements Notify
{
    public function __construct(private CustomerLocales $locales) {}

    public function send(string $event, string $phone, array $variables = [], ?int $customerId = null, ?string $dedupeScope = null): int
    {
        $templates = NotificationTemplate::query()->where('event', $event)->where('is_active', true)->get();
        if ($templates->isEmpty()) {
            return 0;
        }

        $locale = $this->locale($customerId);
        $variables += ['store' => Settings::get('store_name'), 'store_phone' => Settings::get('store_phone')];

        $queued = 0;
        foreach ($templates as $template) {
            $key = $dedupeScope === null ? null : "{$event}:{$dedupeScope}:{$template->channel}";

            try {
                $log = NotificationLog::create([
                    'channel' => $template->channel,
                    'event' => $event,
                    'recipient' => $phone,
                    'customer_id' => $customerId,
                    'locale' => $locale,
                    'body' => TemplateRenderer::render($template->body($locale), $variables),
                    'status' => NotificationLog::QUEUED,
                    'dedupe_key' => $key,
                ]);
            } catch (UniqueConstraintViolationException) {
                continue; // a replayed event: this message already exists
            }

            SendNotificationJob::dispatch($log->id)->afterCommit();
            $queued++;
        }

        return $queued;
    }

    private function locale(?int $customerId): string
    {
        $locale = $customerId === null ? null : $this->locales->for($customerId);

        return in_array($locale, ['en', 'bn'], true) ? $locale : config('notifications.default_locale');
    }
}
