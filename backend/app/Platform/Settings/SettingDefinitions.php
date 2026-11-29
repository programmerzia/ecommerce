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
            // CONTEXT §6 #4 decided as a setting: Bangladesh retail prices are normally VAT-inclusive.
            new SettingDefinition('vat_inclusive', 'bool', true, 'Prices include VAT (the VAT is reported as included, the total does not change).', 'tax', []),
            new SettingDefinition('vat_bin', 'string', '', 'The seller\'s VAT Business Identification Number (BIN) printed on invoices.', 'tax', ['max:30']),
            // Checkout: COD refused below this grand total (0 = no minimum).
            new SettingDefinition('cod_min_order', 'money', 0, 'Smallest order total payable by cash on delivery (poisha, 0 = no minimum).', 'orders', ['max:100000000']),
            // RET-03: the delivery charge is refunded only when the whole order comes back as damaged or wrong.
            new SettingDefinition('refund_delivery_charge_on_full_return', 'bool', false, 'Refund the delivery charge when every item of an order is returned as damaged or wrong item.', 'returns', []),
            // INV-06 (reduced): a variant without its own low-stock threshold is low at or below this many available units.
            new SettingDefinition('low_stock_default_threshold', 'int', 5, 'Store-wide low-stock threshold for variants that have none of their own.', 'inventory', ['min:0', 'max:100000']),
            // ENG-01: false = a new review waits for a moderator.
            new SettingDefinition('reviews_auto_approve', 'bool', false, 'Publish new product reviews without moderation.', 'reviews', []),
            new SettingDefinition('store_name', 'string', 'My Store', 'Store name shown on the storefront and invoices.', 'store', ['required', 'max:150']),
            new SettingDefinition('store_phone', 'string', '', 'Customer support phone number.', 'store', ['max:30']),
            new SettingDefinition('store_email', 'string', '', 'Customer support email address.', 'store', ['nullable', 'email', 'max:150']),
            new SettingDefinition('store_address', 'string', '', 'Store address printed on invoices.', 'store', ['max:500']),
            new SettingDefinition('store_name_bn', 'string', '', 'Store name in Bangla.', 'store', ['max:150']),
            new SettingDefinition('store_address_bn', 'string', '', 'Store address in Bangla.', 'store', ['max:500']),
            new SettingDefinition('whatsapp_number', 'string', '', 'WhatsApp number customers can message.', 'store', ['max:30']),
            new SettingDefinition('facebook_url', 'string', '', 'Facebook page link.', 'store', ['url', 'max:255']),
            new SettingDefinition('instagram_url', 'string', '', 'Instagram profile link.', 'store', ['url', 'max:255']),
            new SettingDefinition('youtube_url', 'string', '', 'YouTube channel link.', 'store', ['url', 'max:255']),
            new SettingDefinition('tiktok_url', 'string', '', 'TikTok profile link.', 'store', ['url', 'max:255']),
            new SettingDefinition('topbar_message_en', 'string', '', 'Announcement strip above the header, English.', 'store', ['max:200']),
            new SettingDefinition('topbar_message_bn', 'string', '', 'Announcement strip above the header, Bangla.', 'store', ['max:200']),
            new SettingDefinition('store_logo_url', 'string', '', 'Logo image URL (upload it in the media library first).', 'store', ['max:500']),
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
