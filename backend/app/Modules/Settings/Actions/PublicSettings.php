<?php

namespace App\Modules\Settings\Actions;

use App\Platform\Settings\SettingDefinitions;
use App\Platform\Settings\Settings;
use Illuminate\Support\Facades\Cache;

/**
 * The storefront-safe subset of the settings. An allow-list: a new setting is private until it is added here.
 * Cached as a plain array; Settings::setMany forgets the cache on every write.
 */
class PublicSettings
{
    private const KEYS = [
        'store_name', 'store_name_bn', 'store_phone', 'store_email', 'store_address', 'store_address_bn', 'whatsapp_number',
        'facebook_url', 'instagram_url', 'youtube_url', 'tiktok_url', 'topbar_message_en', 'topbar_message_bn',
        'store_logo_url', 'free_delivery_threshold', 'cod_limit', 'return_window_days', 'vat_rate_bp',
    ];

    /** @return array<string, mixed> */
    public function handle(): array
    {
        return Cache::rememberForever(Settings::PUBLIC_CACHE_KEY, function () {
            $out = [];
            foreach (self::KEYS as $key) {
                $out[$key] = Settings::toPlain(Settings::get($key));
            }

            // Another module adds vat_inclusive; read it defensively (prices include VAT by default).
            $out['vat_inclusive'] = SettingDefinitions::has('vat_inclusive') ? (bool) Settings::get('vat_inclusive') : true;
            // The seller's BIN is printed on invoices, so it is public by nature.
            $out['vat_bin'] = SettingDefinitions::has('vat_bin') ? (string) Settings::get('vat_bin') : '';

            foreach (['free_delivery_threshold', 'cod_limit'] as $money) {
                $out[$money] = ['amount' => $out[$money], 'currency' => 'BDT'];
            }

            return $out;
        });
    }
}
