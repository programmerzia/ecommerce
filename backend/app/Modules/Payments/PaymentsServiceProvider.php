<?php

namespace App\Modules\Payments;

use App\Modules\Payments\Contracts\OrderPayments;
use App\Modules\Payments\Contracts\PaymentRefunds;
use App\Modules\Payments\Contracts\PaymentReports;
use App\Modules\Payments\Contracts\PaymentStatistics;
use App\Modules\Payments\Listeners\SettleCodOnShipmentOutcome;
use App\Modules\Payments\Queries\PaymentReportQueries;
use App\Modules\Payments\Support\EloquentPaymentRefunds;
use App\Modules\Payments\Support\EloquentPaymentStatistics;
use App\Modules\Payments\Support\PaymentService;
use App\Modules\Shipping\Events\ShipmentDelivered;
use App\Modules\Shipping\Events\ShipmentReturned;
use App\Platform\Modules\ModuleServiceProvider;
use Illuminate\Support\Facades\Event;

class PaymentsServiceProvider extends ModuleServiceProvider
{
    public function register(): void
    {
        $this->app->bind(OrderPayments::class, PaymentService::class);
        $this->app->bind(PaymentStatistics::class, EloquentPaymentStatistics::class);   // RPT-01
        $this->app->bind(PaymentReports::class, PaymentReportQueries::class);   // RPT-02
        $this->app->bind(PaymentRefunds::class, EloquentPaymentRefunds::class);   // PAY-08
    }

    public function boot(): void
    {
        parent::boot();

        Event::listen([ShipmentDelivered::class, ShipmentReturned::class], SettleCodOnShipmentOutcome::class);   // PAY-09
    }
}
