<?php

namespace App\Platform\Modules;

use Illuminate\Support\Facades\Route;
use Illuminate\Support\ServiceProvider;
use ReflectionClass;

/**
 * Base class for every module's service provider.
 *
 * A module is a folder under app/Modules/<Name>/ that owns its tables,
 * routes and business rules. Extending this class wires, by convention:
 *
 *   Database/Migrations/*.php  -> loaded into `php artisan migrate`
 *   Routes/api.php             -> /api/v1/...        (public + customer routes)
 *   Routes/admin.php           -> /api/v1/admin/...  (always behind auth:staff)
 *
 * Register the provider in bootstrap/providers.php. See docs/DEVELOPER_GUIDE.md.
 */
abstract class ModuleServiceProvider extends ServiceProvider
{
    public function boot(): void
    {
        $path = $this->modulePath();

        if (is_dir($path.'/Database/Migrations')) {
            $this->loadMigrationsFrom($path.'/Database/Migrations');
        }

        if ($this->app->routesAreCached()) {
            return;
        }

        if (is_file($path.'/Routes/api.php')) {
            Route::middleware('api')->prefix('api/v1')->group($path.'/Routes/api.php');
        }

        if (is_file($path.'/Routes/admin.php')) {
            Route::middleware(['api', 'auth:staff'])->prefix('api/v1/admin')->group($path.'/Routes/admin.php');
        }
    }

    protected function modulePath(): string
    {
        return dirname((new ReflectionClass(static::class))->getFileName());
    }
}
