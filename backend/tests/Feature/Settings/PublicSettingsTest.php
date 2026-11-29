<?php

use App\Platform\Settings\Settings;
use Illuminate\Support\Facades\Cache;

it('serves the public store settings without auth, as plain values', function () {
    Settings::setMany([
        'store_name' => 'Shobuj Shop', 'store_name_bn' => 'সবুজ শপ', 'whatsapp_number' => '01711223344', 'facebook_url' => 'https://facebook.com/shobuj',
        'topbar_message_bn' => 'ফ্রি ডেলিভারি', 'free_delivery_threshold' => 250000, 'return_window_days' => 10, 'vat_rate_bp' => 1500,
    ]);

    $data = $this->getJson('/api/v1/settings/public')->assertOk()
        ->assertJsonPath('data.store_name_bn', 'সবুজ শপ')
        ->assertJsonPath('data.free_delivery_threshold', ['amount' => 250000, 'currency' => 'BDT'])
        ->assertJsonPath('data.cod_limit.amount', 1500000)
        ->assertJsonPath('data.return_window_days', 10)
        ->assertJsonPath('data.vat_inclusive', true)
        ->json('data');

    expect(array_keys($data))->toEqualCanonicalizing([
        'store_name', 'store_name_bn', 'store_phone', 'store_email', 'store_address', 'store_address_bn', 'whatsapp_number',
        'facebook_url', 'instagram_url', 'youtube_url', 'tiktok_url', 'topbar_message_en', 'topbar_message_bn', 'store_logo_url',
        'free_delivery_threshold', 'cod_limit', 'return_window_days', 'vat_rate_bp', 'vat_inclusive', 'vat_bin',
    ]);
});

it('forgets the cache when a setting changes, and never exposes private settings', function () {
    $this->getJson('/api/v1/settings/public')->assertOk()->assertJsonPath('data.store_name', 'My Store');
    expect(Cache::has(Settings::PUBLIC_CACHE_KEY))->toBeTrue();

    actingAsStaff('super-admin');
    $this->putJson('/api/v1/admin/settings', ['settings' => ['store_name' => 'Renamed', 'instagram_url' => 'https://instagram.com/x']])->assertOk();

    expect(Cache::has(Settings::PUBLIC_CACHE_KEY))->toBeFalse();
    $res = $this->getJson('/api/v1/settings/public')->assertOk()->assertJsonPath('data.store_name', 'Renamed')->assertJsonPath('data.instagram_url', 'https://instagram.com/x');
    expect($res->json('data'))->not->toHaveKey('cod_review_threshold');
});

it('validates the new store settings', function () {
    actingAsStaff('super-admin');

    $this->putJson('/api/v1/admin/settings', ['settings' => ['facebook_url' => 'not a url']])->assertStatus(422);
});
