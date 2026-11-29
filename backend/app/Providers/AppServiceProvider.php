<?php

namespace App\Providers;

use App\Platform\Console\MakeModuleCommand;
use App\Platform\Console\MakeModuleCrudCommand;
use App\Platform\Sms\GuardedSmsGateway;
use App\Platform\Sms\SmsGateway;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        // The admin picks the driver and credentials (Settings > SMS); env is the default until then.
        $this->app->bind(SmsGateway::class, GuardedSmsGateway::class);
    }

    public function boot(): void
    {
        $this->commands([MakeModuleCommand::class, MakeModuleCrudCommand::class]);

        // Fail loudly on N+1 queries, unfillable attributes and missing attributes
        // everywhere except production, where they are only logged.
        Model::shouldBeStrict(! $this->app->isProduction());

        // Keyed by the signed-in user, else by the client IP (real, via trusted proxies only). The Next.js server's own
        // server-side calls carry the shared secret and get a separate, generous bucket instead of one visitor's.
        RateLimiter::for('api', function (Request $request) {
            // The limiter runs before the route's auth middleware, so look the token up on both guards.
            $user = $request->user('customer') ?? $request->user('staff');
            if ($user?->getAuthIdentifier()) {
                return Limit::perMinute((int) config('platform.http.rate_limit_user_per_minute'))->by('u:'.$user::class.':'.$user->getAuthIdentifier());
            }

            if ($this->hasInternalSecret($request)) {
                return Limit::perMinute((int) config('platform.http.rate_limit_ssr_per_minute'))->by('ssr');
            }

            return Limit::perMinute((int) config('platform.http.rate_limit_guest_per_minute'))->by('ip:'.$request->ip());
        });
    }

    /** The request proves it comes from our own Next.js server. Constant-time compare; no configured secret means no. */
    private function hasInternalSecret(Request $request): bool
    {
        $secret = (string) config('platform.http.internal_secret');
        $given = $request->header('X-Internal-Secret');

        return $secret !== '' && is_string($given) && hash_equals($secret, $given);
    }
}
