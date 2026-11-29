<?php

namespace App\Modules\Notifications\Actions;

use App\Modules\Notifications\Jobs\SendNotificationJob;
use App\Modules\Notifications\Models\NotificationLog;
use App\Platform\Audit\Audit;
use App\Platform\Http\ApiException;
use Illuminate\Support\Facades\DB;

class ResendNotification
{
    /** Re-queues a failed row. Only a failed row can be resent: a sent one would double-text the customer. */
    public function handle(NotificationLog $log): NotificationLog
    {
        $requeued = DB::transaction(function () use ($log) {
            $moved = NotificationLog::query()->whereKey($log->id)->where('status', NotificationLog::FAILED)
                ->update(['status' => NotificationLog::QUEUED, 'error' => null, 'updated_at' => now()]);

            if ($moved === 1) {
                Audit::record('notification.resent', $log, ['status' => NotificationLog::FAILED], ['status' => NotificationLog::QUEUED]);
            }

            return $moved === 1;
        });

        if (! $requeued) {
            throw new ApiException('NOTIFICATION_NOT_RESENDABLE', __('Only a failed message can be resent.'), 409);
        }

        SendNotificationJob::dispatch($log->id);

        return $log->refresh();
    }
}
