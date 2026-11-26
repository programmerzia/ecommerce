<?php

namespace App\Platform\Console;

use Illuminate\Console\Command;
use Illuminate\Filesystem\Filesystem;
use Illuminate\Support\Str;

/**
 * php artisan make:module Catalog
 *
 * Creates the standard module skeleton and registers its provider.
 * See docs/DEVELOPER_GUIDE.md for what goes in each folder.
 */
class MakeModuleCommand extends Command
{
    protected $signature = 'make:module {name : StudlyCase module name, e.g. Catalog}';

    protected $description = 'Scaffold a new module under app/Modules';

    public function handle(Filesystem $files): int
    {
        $name = Str::studly($this->argument('name'));
        $path = app_path('Modules/'.$name);

        if ($files->isDirectory($path)) {
            $this->error("Module [{$name}] already exists.");

            return self::FAILURE;
        }

        foreach (['Actions', 'Contracts', 'Events', 'Http/Controllers/Admin', 'Http/Requests', 'Http/Resources', 'Models', 'Database/Migrations', 'Database/Seeders', 'Routes'] as $dir) {
            $files->makeDirectory($path.'/'.$dir, 0755, true);
            $files->put($path.'/'.$dir.'/.gitkeep', '');
        }

        $files->put($path."/{$name}ServiceProvider.php", <<<PHP
        <?php

        namespace App\\Modules\\{$name};

        use App\\Platform\\Modules\\ModuleServiceProvider;

        class {$name}ServiceProvider extends ModuleServiceProvider
        {
            public function register(): void
            {
                // Bind this module's Contracts to their implementations here.
            }
        }

        PHP);

        $files->put($path.'/Routes/api.php', "<?php\n\nuse Illuminate\\Support\\Facades\\Route;\n\n// Prefix: /api/v1  (public and customer routes; add ->middleware('auth:customer') where needed)\n");
        $files->put($path.'/Routes/admin.php', "<?php\n\nuse Illuminate\\Support\\Facades\\Route;\n\n// Prefix: /api/v1/admin  (already behind auth:staff; add ->middleware('can:<permission>') per route)\n");

        $this->registerProvider($files, $name);

        $files->makeDirectory(base_path('tests/Feature/'.$name), 0755, true, true);

        $this->info("Module [{$name}] created at app/Modules/{$name} and registered in bootstrap/providers.php.");
        $this->line('Next: add a migration, then follow docs/DEVELOPER_GUIDE.md.');

        return self::SUCCESS;
    }

    private function registerProvider(Filesystem $files, string $name): void
    {
        $file = base_path('bootstrap/providers.php');
        $class = "App\\Modules\\{$name}\\{$name}ServiceProvider";
        $contents = $files->get($file);

        if (str_contains($contents, $class)) {
            return;
        }

        $contents = preg_replace('/^use App\\\\Providers\\\\AppServiceProvider;$/m', "use {$class};\n\$0", $contents, 1);
        $contents = preg_replace('/\n\];\s*$/', "\n    {$name}ServiceProvider::class,\n];\n", $contents, 1);

        $files->put($file, $contents);
    }
}
