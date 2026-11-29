<?php

use App\Modules\Cart\CartServiceProvider;
use App\Modules\Catalog\CatalogServiceProvider;
use App\Modules\Checkout\CheckoutServiceProvider;
use App\Modules\Cms\CmsServiceProvider;
use App\Modules\Engagement\EngagementServiceProvider;
use App\Modules\Geo\GeoServiceProvider;
use App\Modules\Identity\IdentityServiceProvider;
use App\Modules\Inventory\InventoryServiceProvider;
use App\Modules\Media\MediaServiceProvider;
use App\Modules\Notifications\NotificationsServiceProvider;
use App\Modules\Orders\OrdersServiceProvider;
use App\Modules\Payments\PaymentsServiceProvider;
use App\Modules\Promotions\PromotionsServiceProvider;
use App\Modules\Reporting\ReportingServiceProvider;
use App\Modules\Returns\ReturnsServiceProvider;
use App\Modules\Settings\SettingsServiceProvider;
use App\Modules\Shipping\ShippingServiceProvider;
use App\Providers\AppServiceProvider;

return [
    AppServiceProvider::class,

    // Modules. Add one line per module (php artisan make:module <Name> does it for you).
    GeoServiceProvider::class,
    IdentityServiceProvider::class,
    CatalogServiceProvider::class,
    SettingsServiceProvider::class,
    MediaServiceProvider::class,
    InventoryServiceProvider::class,
    CartServiceProvider::class,
    PromotionsServiceProvider::class,
    OrdersServiceProvider::class,
    PaymentsServiceProvider::class,
    CheckoutServiceProvider::class,
    ShippingServiceProvider::class,
    NotificationsServiceProvider::class,
    CmsServiceProvider::class,
    ReportingServiceProvider::class,
    EngagementServiceProvider::class,
    ReturnsServiceProvider::class,
];
