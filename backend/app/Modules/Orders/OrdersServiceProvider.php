<?php

namespace App\Modules\Orders;

use App\Modules\Orders\Actions\CreateOrder;
use App\Modules\Orders\Actions\TransitionOrder;
use App\Modules\Orders\Contracts\OrderHistory;
use App\Modules\Orders\Contracts\OrderLifecycle;
use App\Modules\Orders\Contracts\OrderWriter;
use App\Modules\Orders\Support\HistoryRecorder;
use App\Platform\Modules\ModuleServiceProvider;

class OrdersServiceProvider extends ModuleServiceProvider
{
    public function register(): void
    {
        $this->app->bind(OrderWriter::class, CreateOrder::class);
        $this->app->bind(OrderLifecycle::class, TransitionOrder::class);
        $this->app->bind(OrderHistory::class, HistoryRecorder::class);
    }
}
