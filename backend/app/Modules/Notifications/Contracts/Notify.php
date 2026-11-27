<?php

namespace App\Modules\Notifications\Contracts;

/**
 * PUBLIC CONTRACT: the one way any module sends a customer message (NTF-01).
 *
 * Looks up the active templates of the event, picks the language (the customer's saved locale; Bangla for guests),
 * renders, writes one `notification_logs` row per channel and queues one job per channel on the `notifications`
 * queue. Nothing is sent inside the caller's request or transaction, and a provider failure never reaches the caller.
 */
interface Notify
{
    /**
     * @param  string  $event  e.g. `order.placed` (NotificationEvents)
     * @param  string  $phone  normalized 8801XXXXXXXXX
     * @param  array<string, scalar|null>  $variables  placeholder values; `store` and `store_phone` are added from Settings
     * @param  int|null  $customerId  picks the customer's locale; null for a guest
     * @param  string|null  $dedupeScope  e.g. `order:42`. The same (event, scope, channel) is sent at most once, ever.
     *                                    Null means no deduplication.
     * @return int number of messages queued (0 for a duplicate, an inactive or missing template)
     */
    public function send(string $event, string $phone, array $variables = [], ?int $customerId = null, ?string $dedupeScope = null): int;
}
