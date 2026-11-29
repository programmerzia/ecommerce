<?php

use App\Platform\Idempotency\IdempotencyKey;
use App\Platform\Media\Media;
use Illuminate\Support\Facades\Schedule;

/*
| Scheduled jobs. Production runs `php artisan schedule:work` (or cron -> schedule:run).
| Modules add their own entries here, e.g. releasing expired stock reservations
| (task INV-04) and reconciling stuck payments (task PAY-06).
*/

Schedule::command('sanctum:prune-expired --hours=24')->daily();

Schedule::call(fn () => IdempotencyKey::where('created_at', '<', now()->subDays(2))->delete())
    ->name('prune-idempotency-keys')
    ->daily();

Schedule::call(fn () => Media::pruneUnattached())
    ->name('prune-unattached-uploads')
    ->hourly();

Schedule::command('cart:prune-guest')->daily();

// INV-04: lapsed online-payment reservations are released and their unpaid orders cancelled. withoutOverlapping is
// belt and braces: the command is safe to overlap anyway.
Schedule::command('inventory:expire-reservations')->everyMinute()->withoutOverlapping(5)->onOneServer();

// NTF-04: inbox messages older than 90 days are deleted.
Schedule::command('notifications:prune-inbox')->daily();
