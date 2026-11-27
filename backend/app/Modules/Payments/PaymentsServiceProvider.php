<?php

namespace App\Modules\Payments;

use App\Modules\Payments\Contracts\OrderPayments;
use App\Modules\Payments\Support\PaymentService;
use App\Platform\Modules\ModuleServiceProvider;

class PaymentsServiceProvider extends ModuleServiceProvider
{
    public function register(): void
    {
        $this->app->bind(OrderPayments::class, PaymentService::class);
    }
}
