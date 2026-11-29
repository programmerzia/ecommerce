<?php

use App\Platform\Http\ExceptionRenderer;
use App\Platform\Http\Middleware\AssignRequestId;
use App\Platform\Http\Middleware\ForceJsonResponse;
use App\Platform\Http\Middleware\SetLocale;
use App\Platform\Idempotency\EnsureIdempotency;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Request;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        // Platform-level routes only. Each module registers its own routes
        // through App\Platform\Modules\ModuleServiceProvider.
        api: __DIR__.'/../routes/api.php',
        apiPrefix: 'api/v1',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware): void {
        $middleware->api(prepend: [
            ForceJsonResponse::class,
            AssignRequestId::class,
            SetLocale::class,
        ]);

        // Believe X-Forwarded-For / -Proto only from the configured proxies (TRUSTED_PROXIES, config/platform.php), so
        // the rate limits and audit rows see the visitor and a forged header from anyone else changes nothing.
        $middleware->trustProxies(
            at: (string) env('TRUSTED_PROXIES', '127.0.0.1,::1'),
            headers: Request::HEADER_X_FORWARDED_FOR | Request::HEADER_X_FORWARDED_PROTO,
        );

        // Uses the `api` rate limiter defined in AppServiceProvider.
        $middleware->throttleApi();

        $middleware->alias([
            'idempotent' => EnsureIdempotency::class,
        ]);
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        ExceptionRenderer::register($exceptions);
    })->create();
