<?php

namespace App\Platform\Settings;

use InvalidArgumentException;

/**
 * The registry of every setting the platform knows. A key that is not here
 * cannot be read or written. Add a setting by adding a line to all().
 *
 * Defaults come from docs/CONTEXT.md §6 (the decisions the business still owes).
 */
final class SettingDefinitions
{
    /** @var array<string, SettingDefinition>|null */
    private static ?array $cache = null;

    /** @return array<string, SettingDefinition> */
    public static function all(): array
    {
        return self::$cache ??= collect([
            // CONTEXT §6 #8: threshold ৳2,000 as shown on the storefront.
            new SettingDefinition('free_delivery_threshold', 'money', 200000, 'Orders at or above this subtotal ship free (poisha).', 'shipping', ['max:100000000']),
            // CONTEXT §6 #5 / §4: COD limit ৳15,000.
            new SettingDefinition('cod_limit', 'money', 1500000, 'Maximum order total payable by cash on delivery (poisha).', 'orders', ['max:100000000']),
            // ORD-07: COD orders above this total are flagged for manual review (between it and the limit above).
            // Not decided by the business (CONTEXT §6 #5): ৳10,000 until it is.
            new SettingDefinition('cod_review_threshold', 'money', 1000000, 'COD orders with a total above this are flagged for manual review (poisha).', 'orders', ['max:100000000']),
            // CONTEXT §6 #6: 7 days.
            new SettingDefinition('return_window_days', 'int', 7, 'Days after delivery during which a return can be requested.', 'returns', ['min:0', 'max:365']),
            // CONTEXT §6 #4: tax stored as zero until the business decides.
            new SettingDefinition('vat_rate_bp', 'int', 0, 'VAT rate in basis points (1500 = 15%).', 'tax', ['min:0', 'max:10000']),
            new SettingDefinition('store_name', 'string', 'My Store', 'Store name shown on the storefront and invoices.', 'store', ['required', 'max:150']),
            new SettingDefinition('store_phone', 'string', '', 'Customer support phone number.', 'store', ['max:30']),
            new SettingDefinition('store_email', 'string', '', 'Customer support email address.', 'store', ['nullable', 'email', 'max:150']),
            new SettingDefinition('store_address', 'string', '', 'Store address printed on invoices.', 'store', ['max:500']),
        ])->keyBy('key')->all();
    }

    public static function get(string $key): SettingDefinition
    {
        return self::all()[$key] ?? throw new InvalidArgumentException("Unknown setting [{$key}].");
    }

    public static function has(string $key): bool
    {
        return isset(self::all()[$key]);
    }
}
