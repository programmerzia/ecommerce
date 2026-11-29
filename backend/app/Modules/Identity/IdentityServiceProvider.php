<?php

namespace App\Modules\Identity;

use App\Modules\Identity\Contracts\CustomerDirectory;
use App\Modules\Identity\Contracts\CustomerLocales;
use App\Modules\Identity\Contracts\CustomerStatistics;
use App\Modules\Identity\Contracts\StaffDirectory;
use App\Modules\Identity\Models\Staff;
use App\Modules\Identity\Support\EloquentCustomerDirectory;
use App\Modules\Identity\Support\EloquentCustomerLocales;
use App\Modules\Identity\Support\EloquentCustomerStatistics;
use App\Modules\Identity\Support\EloquentStaffDirectory;
use App\Modules\Identity\Support\Permissions;
use App\Platform\Modules\ModuleServiceProvider;
use Illuminate\Support\Facades\Gate;

class IdentityServiceProvider extends ModuleServiceProvider
{
    public function register(): void
    {
        $this->app->bind(StaffDirectory::class, EloquentStaffDirectory::class);
        $this->app->bind(CustomerLocales::class, EloquentCustomerLocales::class);
        $this->app->bind(CustomerDirectory::class, EloquentCustomerDirectory::class);   // ENG-01
        $this->app->bind(CustomerStatistics::class, EloquentCustomerStatistics::class);   // RPT-01
    }

    public function boot(): void
    {
        parent::boot();

        // A super admin passes every permission check, including ones added later.
        Gate::before(fn ($user, string $ability) => $user instanceof Staff && $user->hasRole(Permissions::SUPER_ADMIN) ? true : null);
    }
}
