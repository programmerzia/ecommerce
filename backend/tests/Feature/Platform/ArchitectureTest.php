<?php

use Symfony\Component\Finder\Finder;

/*
| These tests ARE the architecture. If one fails, change your code, not the test.
| Rules: docs/ARCHITECTURE.md §3.
*/

/** @return array<string, list<string>> relative file => imported classes */
function importsIn(string $directory): array
{
    $imports = [];

    foreach (Finder::create()->files()->name('*.php')->in($directory) as $file) {
        preg_match_all('/^use\s+([^;]+);/m', $file->getContents(), $matches);
        $imports[$file->getRelativePathname()] = $matches[1];
    }

    return $imports;
}

it('lets a module reach another module only through its Contracts or Events', function () {
    $violations = [];

    foreach (glob(app_path('Modules/*'), GLOB_ONLYDIR) as $moduleDir) {
        $module = basename($moduleDir);

        foreach (importsIn($moduleDir) as $file => $classes) {
            foreach ($classes as $class) {
                if (preg_match('/^App\\\\Modules\\\\(\w+)\\\\(\w+)/', $class, $m) && $m[1] !== $module && ! in_array($m[2], ['Contracts', 'Events'], true)) {
                    $violations[] = "{$module}/{$file} imports {$class}";
                }
            }
        }
    }

    expect($violations)->toBeEmpty();
});

it('keeps the platform kernel independent of every module', function () {
    $violations = [];

    foreach (importsIn(app_path('Platform')) as $file => $classes) {
        foreach ($classes as $class) {
            if (str_starts_with($class, 'App\\Modules\\')) {
                $violations[] = "Platform/{$file} imports {$class}";
            }
        }
    }

    expect($violations)->toBeEmpty();
});

it('never reads env() outside config files', function () {
    $violations = [];

    foreach (Finder::create()->files()->name('*.php')->in(app_path()) as $file) {
        if (preg_match('/(?<![\w>:$])env\(/', $file->getContents())) {
            $violations[] = $file->getRelativePathname();
        }
    }

    expect($violations)->toBeEmpty();
});

it('never declares a float money column', function () {
    $violations = [];
    $paths = array_merge([database_path('migrations')], glob(app_path('Modules/*/Database/Migrations'), GLOB_ONLYDIR));

    foreach (Finder::create()->files()->name('*.php')->in($paths) as $file) {
        if (preg_match('/->(float|double)\(/', $file->getContents())) {
            $violations[] = $file->getRelativePathname();
        }
    }

    expect($violations)->toBeEmpty();
});
