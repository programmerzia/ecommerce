<?php

use App\Platform\Http\ApiResponse;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Route;

/*
| Platform routes only (prefix /api/v1). Business endpoints live in
| app/Modules/<Name>/Routes/{api,admin}.php.
*/

Route::get('/health', function () {
    $check = function (callable $probe): string {
        try {
            $probe();

            return 'ok';
        } catch (Throwable) {
            return 'down';
        }
    };

    $checks = [
        'database' => $check(fn () => DB::select('select 1')),
        'cache' => $check(fn () => Cache::put('health', 1, 5)),
    ];

    $healthy = ! in_array('down', $checks, true);

    return ApiResponse::success([
        'status' => $healthy ? 'ok' : 'degraded',
        'checks' => $checks,
        'time' => now()->toIso8601String(),
    ], $healthy ? 'OK' : 'Degraded', $healthy ? 200 : 503);
});
