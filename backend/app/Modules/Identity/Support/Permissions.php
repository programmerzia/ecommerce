<?php

namespace App\Modules\Identity\Support;

/**
 * The single source of truth for staff permissions and the default roles
 * (SRS §3). Naming: `<resource>.<action>`.
 *
 * When your module needs a permission: add it here, map it to roles, run
 * `php artisan db:seed --class="App\Modules\Identity\Database\Seeders\RolesAndPermissionsSeeder"`.
 * The seeder is idempotent and never removes a permission an admin granted by hand.
 */
final class Permissions
{
    public const SUPER_ADMIN = 'super-admin';

    /** @var list<string> */
    public const ALL = [
        // Foundation
        'staff.view', 'staff.manage',
        'roles.manage',
        'audit-logs.view',
        'delivery-zones.view', 'delivery-zones.manage',
        'customers.view', 'customers.manage',

        // Reserved for the modules in docs/tasks/ - listed now so roles are complete from day one.
        'catalog.view', 'catalog.manage',
        'inventory.view', 'inventory.adjust',
        'orders.view', 'orders.manage', 'orders.cancel',
        'payments.view', 'payments.refund',
        'shipments.view', 'shipments.manage',
        'cod-settlements.view', 'cod-settlements.manage',
        'coupons.view', 'coupons.manage',
        'returns.view', 'returns.manage',
        'reviews.view', 'reviews.moderate',
        'support.view', 'support.reply',
        'cms.manage',
        'media.upload',
        'reports.view', 'reports.export',
        'settings.view', 'settings.update',
        'notifications.view', 'notifications.manage',
        'sms.configure',
    ];

    /**
     * Role => permissions. `super-admin` is not listed: it passes every check
     * through Gate::before in IdentityServiceProvider.
     *
     * @var array<string, list<string>>
     */
    public const ROLES = [
        'admin' => [
            'staff.view', 'audit-logs.view', 'settings.view', 'delivery-zones.view', 'delivery-zones.manage',
            'customers.view', 'customers.manage', 'catalog.view', 'catalog.manage',
            'inventory.view', 'inventory.adjust', 'orders.view', 'orders.manage', 'orders.cancel',
            'payments.view', 'shipments.view', 'shipments.manage', 'cod-settlements.view',
            'coupons.view', 'coupons.manage', 'returns.view', 'returns.manage', 'reviews.view', 'reviews.moderate',
            'support.view', 'support.reply', 'cms.manage', 'reports.view', 'reports.export', 'media.upload',
            'notifications.view', 'notifications.manage', 'sms.configure',
        ],
        'product-manager' => ['catalog.view', 'catalog.manage', 'inventory.view', 'reviews.view', 'reviews.moderate', 'media.upload'],
        'inventory-manager' => ['catalog.view', 'inventory.view', 'inventory.adjust'],
        'order-manager' => ['orders.view', 'orders.manage', 'orders.cancel', 'customers.view', 'shipments.view', 'returns.view', 'returns.manage'],
        'accounts-manager' => ['orders.view', 'payments.view', 'payments.refund', 'cod-settlements.view', 'cod-settlements.manage', 'reports.view', 'reports.export'],
        'customer-support' => ['orders.view', 'customers.view', 'returns.view', 'support.view', 'support.reply'],
        'delivery-manager' => ['orders.view', 'shipments.view', 'shipments.manage', 'delivery-zones.view', 'delivery-zones.manage', 'cod-settlements.view'],
    ];
}
