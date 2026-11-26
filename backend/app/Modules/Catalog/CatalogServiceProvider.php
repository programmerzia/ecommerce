<?php

namespace App\Modules\Catalog;

use App\Modules\Catalog\Console\ReindexProductSearch;
use App\Modules\Catalog\Contracts\ProductCatalog;
use App\Modules\Catalog\Support\EloquentProductCatalog;
use App\Platform\Modules\ModuleServiceProvider;

class CatalogServiceProvider extends ModuleServiceProvider
{
    public function register(): void
    {
        // Bind this module's Contracts to their implementations here.
        $this->app->bind(ProductCatalog::class, EloquentProductCatalog::class);
    }

    public function boot(): void
    {
        parent::boot();

        $this->commands([ReindexProductSearch::class]);
    }
}
