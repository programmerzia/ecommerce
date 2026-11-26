<?php

namespace App\Platform\Console;

use Illuminate\Console\Command;
use Illuminate\Filesystem\Filesystem;
use Illuminate\Support\Str;

/**
 * php artisan make:module-crud Catalog Brand
 *
 * Generates a complete, working, tested CRUD slice inside a module:
 * migration, model, two FormRequests, resource, public and admin
 * controllers, three Actions, routes and a feature test.
 *
 * The output follows every rule in docs/ARCHITECTURE.md, so the way to
 * start a feature is: generate, run the tests, then change the columns.
 * Templates: backend/stubs/module-crud/.
 */
class MakeModuleCrudCommand extends Command
{
    protected $signature = 'make:module-crud
        {module : Existing or new module, e.g. Catalog}
        {model : Singular StudlyCase model, e.g. Brand}
        {--permission= : Permission prefix, e.g. catalog (default: the module name in kebab-case)}';

    protected $description = 'Generate a full CRUD slice (migration, model, requests, resource, controllers, actions, routes, test) in a module';

    public function handle(Filesystem $files): int
    {
        $module = Str::studly($this->argument('module'));
        $model = Str::studly($this->argument('model'));
        $modulePath = app_path('Modules/'.$module);

        if (! $files->isDirectory($modulePath)) {
            $this->call('make:module', ['name' => $module]);
        }

        if ($files->exists("{$modulePath}/Models/{$model}.php")) {
            $this->error("{$module}/Models/{$model}.php already exists. Nothing was generated.");

            return self::FAILURE;
        }

        $permission = $this->option('permission') ?: Str::kebab($module);
        $table = Str::snake(Str::pluralStudly($model));

        $replace = [
            '{{Module}}' => $module,
            '{{Model}}' => $model,
            '{{model}}' => Str::camel($model),
            '{{models}}' => Str::camel(Str::pluralStudly($model)),
            '{{table}}' => $table,
            '{{route}}' => Str::kebab(Str::pluralStudly($model)),
            '{{snake}}' => Str::snake($model),
            '{{SNAKE}}' => Str::upper(Str::snake($model)),
            '{{human}}' => Str::lower(Str::headline($model)),
            '{{humans}}' => Str::lower(Str::headline(Str::pluralStudly($model))),
            '{{Human}}' => Str::ucfirst(Str::lower(Str::headline($model))),
            '{{permission}}' => $permission,
        ];

        $targets = [
            'migration' => "{$modulePath}/Database/Migrations/".now()->format('Y_m_d_His')."_create_{$table}_table.php",
            'model' => "{$modulePath}/Models/{$model}.php",
            'store-request' => "{$modulePath}/Http/Requests/Store{$model}Request.php",
            'update-request' => "{$modulePath}/Http/Requests/Update{$model}Request.php",
            'resource' => "{$modulePath}/Http/Resources/{$model}Resource.php",
            'action-create' => "{$modulePath}/Actions/Create{$model}.php",
            'action-update' => "{$modulePath}/Actions/Update{$model}.php",
            'action-delete' => "{$modulePath}/Actions/Delete{$model}.php",
            'controller' => "{$modulePath}/Http/Controllers/{$model}Controller.php",
            'admin-controller' => "{$modulePath}/Http/Controllers/Admin/{$model}Controller.php",
            'test' => base_path("tests/Feature/{$module}/{$model}CrudTest.php"),
        ];

        foreach ($targets as $stub => $target) {
            $files->ensureDirectoryExists(dirname($target));
            $files->put($target, strtr($files->get(base_path("stubs/module-crud/{$stub}.stub")), $replace));
            $this->line('  created '.Str::after($target, base_path().'/'));
        }

        $this->appendRoutes($files, $modulePath, $module, $replace);

        $this->newLine();
        $this->info("{$model} CRUD generated in the {$module} module.");
        $this->line("Next:  php artisan migrate  &&  php artisan test --filter={$model}Crud");
        $this->line("Permissions used: {$permission}.view and {$permission}.manage. If they are new, add them to");
        $this->line('  app/Modules/Identity/Support/Permissions.php and re-run RolesAndPermissionsSeeder.');
        $this->line('Then: edit the migration, model $fillable, both requests and the resource for your real columns.');

        return self::SUCCESS;
    }

    /** @param  array<string, string>  $r */
    private function appendRoutes(Filesystem $files, string $modulePath, string $module, array $r): void
    {
        $model = $r['{{Model}}'];
        $route = $r['{{route}}'];
        $param = $r['{{model}}'];
        $permission = $r['{{permission}}'];
        $public = "\\App\\Modules\\{$module}\\Http\\Controllers\\{$model}Controller::class";
        $admin = "\\App\\Modules\\{$module}\\Http\\Controllers\\Admin\\{$model}Controller::class";

        $files->append($modulePath.'/Routes/api.php', <<<PHP

        // {$model}
        Route::get('{$route}', [{$public}, 'index']);
        Route::get('{$route}/{slug}', [{$public}, 'show']);

        PHP);

        $files->append($modulePath.'/Routes/admin.php', <<<PHP

        // {$model}  (write permissions are checked in the FormRequests and, for delete, here)
        Route::get('{$route}', [{$admin}, 'index'])->middleware('can:{$permission}.view');
        Route::post('{$route}', [{$admin}, 'store']);
        Route::get('{$route}/{{$param}}', [{$admin}, 'show'])->middleware('can:{$permission}.view');
        Route::patch('{$route}/{{$param}}', [{$admin}, 'update']);
        Route::delete('{$route}/{{$param}}', [{$admin}, 'destroy'])->middleware('can:{$permission}.manage');

        PHP);

        $this->line("  updated app/Modules/{$module}/Routes/api.php and admin.php");
    }
}
