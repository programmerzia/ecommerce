<?php

namespace App\Modules\Inventory;

use App\Modules\Catalog\Events\VariantCreated;
use App\Modules\Inventory\Console\BackfillStockCounters;
use App\Modules\Inventory\Console\ExpireReservations;
use App\Modules\Inventory\Contracts\StockAlerts;
use App\Modules\Inventory\Contracts\StockLedger;
use App\Modules\Inventory\Contracts\StockReports;
use App\Modules\Inventory\Listeners\CreateStockCounter;
use App\Modules\Inventory\Queries\StockReportQueries;
use App\Modules\Inventory\Support\DatabaseStockAlerts;
use App\Modules\Inventory\Support\DatabaseStockLedger;
use App\Platform\Modules\ModuleServiceProvider;
use Illuminate\Support\Facades\Event;

class InventoryServiceProvider extends ModuleServiceProvider
{
    public function register(): void
    {
        $this->app->bind(StockLedger::class, DatabaseStockLedger::class);
        $this->app->bind(StockAlerts::class, DatabaseStockAlerts::class);   // RPT-01
        $this->app->bind(StockReports::class, StockReportQueries::class);   // RPT-03
    }

    public function boot(): void
    {
        parent::boot();

        Event::listen(VariantCreated::class, CreateStockCounter::class);
        $this->commands([BackfillStockCounters::class, ExpireReservations::class]);
    }
}
