<?php

namespace App\Modules\Engagement;

use App\Platform\Modules\ModuleServiceProvider;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;

class EngagementServiceProvider extends ModuleServiceProvider
{
    public function boot(): void
    {
        parent::boot();

        // A ticket costs staff time: per signed-in customer, else per IP.
        RateLimiter::for('support-create', function (Request $request) {
            $customer = $request->bearerToken() !== null ? $request->user('customer') : null;

            return Limit::perMinute((int) config('engagement.ticket_limit_per_minute', 5))->by($customer ? 'c:'.$customer->getAuthIdentifier() : 'ip:'.$request->ip());
        });

        // Looking a ticket up needs its number and phone; the limit stops guessing.
        RateLimiter::for('support-lookup', fn (Request $request) => Limit::perMinute(10)->by('ip:'.$request->ip()));
    }
}
