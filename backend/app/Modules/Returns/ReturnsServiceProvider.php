<?php

namespace App\Modules\Returns;

use App\Modules\Payments\Events\RefundCompleted;
use App\Modules\Returns\Contracts\ReturnDirectory;
use App\Modules\Returns\Contracts\ReturnEligibility;
use App\Modules\Returns\Listeners\MarkReturnRefunded;
use App\Modules\Returns\Support\EligibilityReader;
use App\Modules\Returns\Support\EloquentReturnDirectory;
use App\Platform\Modules\ModuleServiceProvider;
use Illuminate\Support\Facades\Event;

/** Returns and the refunds they lead to (RET-01..03). */
class ReturnsServiceProvider extends ModuleServiceProvider
{
    public function register(): void
    {
        $this->app->bind(ReturnEligibility::class, EligibilityReader::class);
        $this->app->bind(ReturnDirectory::class, EloquentReturnDirectory::class);
    }

    public function boot(): void
    {
        parent::boot();

        Event::listen(RefundCompleted::class, MarkReturnRefunded::class);   // RET-03, gateway refunds completing later
    }
}
