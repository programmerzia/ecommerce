<?php

namespace App\Modules\Orders;

use App\Modules\Identity\Events\CustomerVerified;
use App\Modules\Orders\Actions\CancelOrder;
use App\Modules\Orders\Actions\CreateOrder;
use App\Modules\Orders\Actions\TransitionOrder;
use App\Modules\Orders\Contracts\CustomerOrders;
use App\Modules\Orders\Contracts\DeliveredOrderItems;
use App\Modules\Orders\Contracts\OrderCancellation;
use App\Modules\Orders\Contracts\OrderDirectory;
use App\Modules\Orders\Contracts\OrderFulfilment;
use App\Modules\Orders\Contracts\OrderHistory;
use App\Modules\Orders\Contracts\OrderLifecycle;
use App\Modules\Orders\Contracts\OrderLookup;
use App\Modules\Orders\Contracts\OrderNotificationReader;
use App\Modules\Orders\Contracts\OrderReports;
use App\Modules\Orders\Contracts\OrderReturnSource;
use App\Modules\Orders\Contracts\OrderStatistics;
use App\Modules\Orders\Contracts\OrderWriter;
use App\Modules\Orders\Contracts\PastOrders;
use App\Modules\Orders\Contracts\PhoneBlocklist;
use App\Modules\Orders\Events\OrderPlaced;
use App\Modules\Orders\Listeners\AttachGuestOrders;
use App\Modules\Orders\Listeners\CheckOrderRisk;
use App\Modules\Orders\Listeners\CompleteOrderWhenShipmentsSettle;
use App\Modules\Orders\Queries\OrderReportQueries;
use App\Modules\Orders\Support\EloquentCustomerOrders;
use App\Modules\Orders\Support\EloquentDeliveredOrderItems;
use App\Modules\Orders\Support\EloquentOrderDirectory;
use App\Modules\Orders\Support\EloquentOrderLookup;
use App\Modules\Orders\Support\EloquentOrderNotificationReader;
use App\Modules\Orders\Support\EloquentOrderReturnSource;
use App\Modules\Orders\Support\EloquentOrderStatistics;
use App\Modules\Orders\Support\EloquentPastOrders;
use App\Modules\Orders\Support\EloquentPhoneBlocklist;
use App\Modules\Orders\Support\HistoryRecorder;
use App\Modules\Orders\Support\OrderFulfilmentReader;
use App\Modules\Shipping\Events\ShipmentDelivered;
use App\Modules\Shipping\Events\ShipmentReturned;
use App\Platform\Modules\ModuleServiceProvider;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\RateLimiter;

class OrdersServiceProvider extends ModuleServiceProvider
{
    public function register(): void
    {
        $this->app->bind(OrderWriter::class, CreateOrder::class);
        $this->app->bind(OrderLifecycle::class, TransitionOrder::class);
        $this->app->bind(OrderCancellation::class, CancelOrder::class);
        $this->app->bind(OrderHistory::class, HistoryRecorder::class);
        $this->app->bind(OrderFulfilment::class, OrderFulfilmentReader::class);
        $this->app->bind(OrderNotificationReader::class, EloquentOrderNotificationReader::class);
        $this->app->bind(PastOrders::class, EloquentPastOrders::class);
        $this->app->bind(PhoneBlocklist::class, EloquentPhoneBlocklist::class);   // ORD-07
        $this->app->bind(CustomerOrders::class, EloquentCustomerOrders::class);   // FND-12
        $this->app->bind(OrderStatistics::class, EloquentOrderStatistics::class);   // RPT-01
        $this->app->bind(OrderReports::class, OrderReportQueries::class);   // RPT-02..04
        $this->app->bind(DeliveredOrderItems::class, EloquentDeliveredOrderItems::class);   // ENG-01
        $this->app->bind(OrderLookup::class, EloquentOrderLookup::class);   // ENG-03
        $this->app->bind(OrderDirectory::class, EloquentOrderDirectory::class);   // admin lists of other modules
        $this->app->bind(OrderReturnSource::class, EloquentOrderReturnSource::class);   // RET-01, RET-02
    }

    public function boot(): void
    {
        parent::boot();

        // Guest order lookups (track, guest cancel): 10 a minute per IP, so an order number cannot be guessed against phones.
        RateLimiter::for('order-lookup', fn (Request $request) => Limit::perMinute((int) config('orders.lookup_limit_per_minute'))->by('ip:'.$request->ip()));

        Event::listen(CustomerVerified::class, AttachGuestOrders::class);
        Event::listen(OrderPlaced::class, CheckOrderRisk::class);   // ORD-07
        Event::listen([ShipmentDelivered::class, ShipmentReturned::class], CompleteOrderWhenShipmentsSettle::class);   // SHP-07
    }
}
