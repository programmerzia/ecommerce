<?php

namespace App\Modules\Notifications;

use App\Modules\Notifications\Actions\QueueNotification;
use App\Modules\Notifications\Console\PruneInboxCommand;
use App\Modules\Notifications\Contracts\Notify;
use App\Modules\Notifications\Listeners\SendOrderMessage;
use App\Modules\Notifications\Listeners\SendShipmentMessage;
use App\Modules\Orders\Events\OrderCancelled;
use App\Modules\Orders\Events\OrderConfirmed;
use App\Modules\Orders\Events\OrderPlaced;
use App\Modules\Shipping\Events\ShipmentDelivered;
use App\Modules\Shipping\Events\ShipmentDispatched;
use App\Modules\Shipping\Events\ShipmentOutForDelivery;
use App\Modules\Shipping\Events\ShipmentReturned;
use App\Platform\Modules\ModuleServiceProvider;
use Illuminate\Support\Facades\Event;

class NotificationsServiceProvider extends ModuleServiceProvider
{
    public function register(): void
    {
        $this->app->bind(Notify::class, QueueNotification::class);
    }

    public function boot(): void
    {
        parent::boot();

        if ($this->app->runningInConsole()) {
            $this->commands([PruneInboxCommand::class]);
        }

        Event::listen(OrderPlaced::class, [SendOrderMessage::class, 'onPlaced']);
        Event::listen(OrderConfirmed::class, [SendOrderMessage::class, 'onConfirmed']);
        Event::listen(OrderCancelled::class, [SendOrderMessage::class, 'onCancelled']);
        Event::listen(ShipmentDispatched::class, [SendShipmentMessage::class, 'onDispatched']);
        Event::listen(ShipmentOutForDelivery::class, [SendShipmentMessage::class, 'onOutForDelivery']);
        Event::listen(ShipmentDelivered::class, [SendShipmentMessage::class, 'onDelivered']);
        Event::listen(ShipmentReturned::class, [SendShipmentMessage::class, 'onReturned']);
    }
}
