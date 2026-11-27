<?php

use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;

/** Uploads a banner image through the API (as the signed-in staff member) and returns its stored path. */
function cmsUploadBanner(string $name = 'b.jpg'): string
{
    Storage::fake('media');

    return test()->postJson('/api/v1/admin/uploads', ['file' => UploadedFile::fake()->image($name, 1200, 400), 'purpose' => 'banner'])
        ->assertCreated()->json('data.path');
}

/** @return array<string, mixed> */
function cmsBannerBody(array $overrides = []): array
{
    return array_replace([
        'placement' => 'hero', 'title_en' => 'Eid sale', 'title_bn' => 'ঈদ সেল', 'subtitle_en' => 'Up to 40% off', 'subtitle_bn' => '৪০% পর্যন্ত ছাড়',
        'cta_label_en' => 'Shop now', 'cta_label_bn' => 'কিনুন', 'link_url' => '/products', 'sort_order' => 1,
    ], $overrides);
}
