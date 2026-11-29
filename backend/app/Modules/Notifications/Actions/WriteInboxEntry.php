<?php

namespace App\Modules\Notifications\Actions;

use App\Modules\Notifications\Models\CustomerNotification;
use App\Modules\Notifications\Models\NotificationTemplate;
use App\Modules\Notifications\Support\InboxTitles;
use App\Modules\Notifications\Support\TemplateRenderer;
use App\Platform\Settings\Settings;
use Illuminate\Database\UniqueConstraintViolationException;

/**
 * NTF-04: the in-app copy of an order or shipment message, for a signed-in customer's own orders only. It reuses the
 * event's SMS template (both languages) and the same dedupe scope, so a replayed event writes nothing twice.
 */
class WriteInboxEntry
{
    /** @param  array<string, scalar|null>  $variables */
    public function handle(string $event, ?int $customerId, ?string $orderPublicId, array $variables, string $dedupeScope): bool
    {
        if ($customerId === null) {
            return false; // a guest has no inbox
        }

        $template = NotificationTemplate::query()->where('event', $event)->where('channel', 'sms')->first();
        if ($template === null) {
            return false;
        }

        $variables += ['store' => Settings::get('store_name'), 'store_phone' => Settings::get('store_phone')];

        try {
            CustomerNotification::create([
                'customer_id' => $customerId,
                'type' => $event,
                'title_en' => InboxTitles::for($event, 'en'),
                'title_bn' => InboxTitles::for($event, 'bn'),
                'body_en' => TemplateRenderer::render($template->body_en, $variables),
                'body_bn' => TemplateRenderer::render($template->body_bn, $variables),
                'order_public_id' => $orderPublicId,
                'dedupe_key' => "{$event}:{$dedupeScope}:{$customerId}",
            ]);
        } catch (UniqueConstraintViolationException) {
            return false;
        }

        return true;
    }
}
