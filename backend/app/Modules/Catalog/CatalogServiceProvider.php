<?php

namespace App\Modules\Catalog;

use App\Modules\Catalog\Console\ReindexProductSearch;
use App\Modules\Catalog\Contracts\CatalogStatistics;
use App\Modules\Catalog\Contracts\HomeCatalog;
use App\Modules\Catalog\Contracts\ProductCatalog;
use App\Modules\Catalog\Support\EloquentCatalogStatistics;
use App\Modules\Catalog\Support\EloquentHomeCatalog;
use App\Modules\Catalog\Support\EloquentProductCatalog;
use App\Platform\Modules\ModuleServiceProvider;

class CatalogServiceProvider extends ModuleServiceProvider
{
    public function register(): void
    {
        // Bind this module's Contracts to their implementations here.
        $this->app->bind(ProductCatalog::class, EloquentProductCatalog::class);
        $this->app->bind(HomeCatalog::class, EloquentHomeCatalog::class);   // CMS-01
        $this->app->bind(CatalogStatistics::class, EloquentCatalogStatistics::class);   // RPT-01
    }

    public function boot(): void
    {
        parent::boot();

        $this->commands([ReindexProductSearch::class]);
    }
}
