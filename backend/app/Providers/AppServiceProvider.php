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

        RateLimiter::for('api', fn (Request $request) => Limit::perMinute(120)->by(
            $request->user()?->getAuthIdentifier() ? 'u:'.$request->user()::class.$request->user()->getAuthIdentifier() : 'ip:'.$request->ip(),
        ));
    }
}
