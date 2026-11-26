<?php

namespace App\Platform\Audit;

use App\Platform\Http\Middleware\AssignRequestId;
use Illuminate\Database\Eloquent\Model;

/**
 * Records who changed what. Required (SRS §14.3) for price changes, stock
 * adjustments, order status changes, payment and refund operations,
 * permission changes and account changes.
 *
 * Call it inside the same DB transaction as the change it describes:
 *
 *   Audit::record('delivery_zone.updated', $zone, $before, $after);
 */
final class Audit
{
    /**
     * @param  array<string, mixed>|null  $old
     * @param  array<string, mixed>|null  $new
     * @param  Model|null  $actor  defaults to the authenticated user of the current request
     */
    public static function record(string $action, ?Model $subject = null, ?array $old = null, ?array $new = null, ?Model $actor = null): AuditLog
    {
        $request = request();
        $actor ??= $request->user();

        return AuditLog::create([
            'actor_type' => $actor?->getMorphClass(),
            'actor_id' => $actor?->getKey(),
            'action' => $action,
            'subject_type' => $subject?->getMorphClass(),
            'subject_id' => $subject?->getKey(),
            'old_values' => $old,
            'new_values' => $new,
            'ip' => $request->ip(),
            'user_agent' => substr((string) $request->userAgent(), 0, 255),
            'request_id' => $request->headers->get(AssignRequestId::HEADER),
        ]);
    }
}
