<?php

return [

    // Browser origins allowed to call the API are set by FRONTEND_URLS in config/cors.php.

    // The shop's calendar: "today" and "this month" in reports start at midnight here. Stored times stay UTC.
    'business_timezone' => env('BUSINESS_TIMEZONE', 'Asia/Dhaka'),

    'sms' => [
        // Defaults only: once an admin saves Settings > SMS, the sms_settings row wins (see SmsConfig).
        // driver: log | null | onecodesoft | ssl_wireless
        'driver' => env('SMS_DRIVER', 'log'),
        'base_url' => env('SMS_BASE_URL', ''),
        'sender_id' => env('SMS_SENDER_ID', ''),
        'sid' => env('SMS_SID', ''),
        'api_token' => env('SMS_API_TOKEN', ''),
        'sending_enabled' => (bool) env('SMS_SENDING_ENABLED', true),
        'daily_limit' => (int) env('SMS_DAILY_LIMIT', 0),
    ],

    'otp' => [
        'length' => 6,
        'ttl_seconds' => (int) env('OTP_TTL_SECONDS', 120),
        'max_verify_attempts' => 5,
        // Sends allowed per phone number per window.
        'max_sends' => (int) env('OTP_MAX_SENDS', 3),
        'send_window_seconds' => (int) env('OTP_SEND_WINDOW_SECONDS', 900),
        // Developer convenience. Honoured ONLY when APP_ENV is local or testing.
        'fixed_code' => env('OTP_FIXED_CODE'),
    ],

    // First super admin, created by RolesAndPermissionsSeeder only while the staff table is empty.
    'bootstrap_admin' => [
        'email' => env('ADMIN_EMAIL'),
        'password' => env('ADMIN_PASSWORD'),
    ],

    'tokens' => [
        'customer_ttl_days' => (int) env('CUSTOMER_TOKEN_TTL_DAYS', 60),
        'staff_ttl_hours' => (int) env('STAFF_TOKEN_TTL_HOURS', 12),
    ],

    'media' => [
        'disk' => 'media',
        'private_disk' => 'documents',
        'max_kb' => (int) env('MEDIA_MAX_KB', 5120),
        'max_width' => (int) env('MEDIA_MAX_WIDTH', 6000),
        'max_height' => (int) env('MEDIA_MAX_HEIGHT', 6000),
        // Sniffed MIME type => stored extension. SVG is deliberately absent.
        'mimes' => ['image/jpeg' => 'jpg', 'image/png' => 'png', 'image/webp' => 'webp'],
        'purposes' => [
            'staff' => ['product', 'brand', 'category', 'banner', 'review', 'return', 'support'],
            'customer' => ['review', 'return', 'support'],
        ],
        // Stored images are scaled down so the long edge is at most this many pixels (never up),
        // and a thumbnail with this long edge is written next to each one as {name}_thumb.{ext}.
        'max_edge' => (int) env('MEDIA_MAX_EDGE', 2000),
        'thumbnail_edge' => (int) env('MEDIA_THUMBNAIL_EDGE', 400),
        'jpeg_quality' => 85,
        'prune_after_hours' => 24,
        'temporary_url_minutes' => 15,
    ],

    'http' => [
        // Addresses of the reverse proxies / the Next.js server allowed to tell the API the real client IP in
        // X-Forwarded-For (comma separated IPs or CIDRs; REMOTE_ADDR trusts the direct caller; * trusts everyone and
        // is only for an API that is reachable solely through a proxy). Anyone else's X-Forwarded-For is ignored.
        'trusted_proxies' => env('TRUSTED_PROXIES', '127.0.0.1,::1'),
        // Shared secret the Next.js server sends as X-Internal-Secret on its own (server-side rendering) calls, so
        // they use the separate `ssr` rate limit instead of one visitor's bucket. Empty disables the mechanism.
        'internal_secret' => env('INTERNAL_API_SECRET', ''),
        'rate_limit_guest_per_minute' => (int) env('RATE_LIMIT_GUEST_PER_MINUTE', 120),
        'rate_limit_user_per_minute' => (int) env('RATE_LIMIT_USER_PER_MINUTE', 300),
        'rate_limit_ssr_per_minute' => (int) env('RATE_LIMIT_SSR_PER_MINUTE', 6000),
    ],

    // Local/test-server demo data (php artisan demo:seed). The staff password comes from DEMO_STAFF_PASSWORD.
    'demo' => [
        'staff_password' => env('DEMO_STAFF_PASSWORD') ?: 'abc123AB',
        // Optional real product photos: <dir>/<product-slug>/1.jpg ... Without them the seeder draws placeholder cards.
        'photos_dir' => env('DEMO_PHOTOS_DIR') ?: storage_path('app/demo-photos'),
    ],
];
