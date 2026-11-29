<?php

use App\Modules\Catalog\Database\Seeders\HouseVendorSeeder;
use App\Modules\Identity\Models\Staff;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;

it('refuses to run in production without --force', function () {
    app()->detectEnvironment(fn () => 'production');

    $this->artisan('demo:seed')->assertFailed();
    expect(DB::table('products')->count())->toBe(0);
});

it('loads a complete demo store, twice, with the same result', function () {
    Storage::fake('media');
    $this->seed(HouseVendorSeeder::class);

    $this->artisan('demo:seed')->assertSuccessful();

    $counts = fn () => collect(['products', 'product_variants', 'product_images', 'categories', 'brands', 'banners', 'home_sections', 'coupons', 'staff', 'customers',
        'customer_addresses', 'orders', 'order_items', 'shipments', 'payments', 'returns', 'refunds', 'product_reviews', 'support_tickets', 'stock_movements', 'customer_notifications'])
        ->mapWithKeys(fn ($t) => [$t => DB::table($t)->count()])->all();
    $first = $counts();

    $orders = DB::table('orders');
    expect($first['products'])->toBeGreaterThanOrEqual(60)->toBeLessThanOrEqual(80)
        ->and($first['orders'])->toBeGreaterThanOrEqual(40)
        ->and($first['customers'])->toBe(12)
        ->and($first['staff'])->toBeGreaterThanOrEqual(8);

    // Every main order state, and the shipment, return and payment states that go with them.
    foreach (['pending_confirmation', 'confirmed', 'processing', 'completed', 'cancelled'] as $status) {
        expect(DB::table('orders')->where('status', $status)->exists())->toBeTrue("no {$status} order");
    }
    expect(DB::table('order_risk_checks')->where('decision', 'review')->whereNull('reviewed_at')->exists())->toBeTrue('no needs-review order');
    foreach (['picked_up', 'in_transit', 'out_for_delivery', 'delivered', 'delivery_failed', 'returned_to_merchant'] as $status) {
        expect(DB::table('shipments')->where('status', $status)->exists())->toBeTrue("no {$status} shipment");
    }
    foreach (['requested', 'approved', 'received', 'refunded', 'rejected'] as $status) {
        expect(DB::table('returns')->where('status', $status)->exists())->toBeTrue("no {$status} return");
    }
    expect(DB::table('product_reviews')->where('status', 'approved')->count())->toBeGreaterThan(5)
        ->and(DB::table('product_reviews')->where('status', 'pending')->count())->toBe(2)
        ->and(DB::table('support_tickets')->count())->toBe(6)
        ->and(DB::table('product_images')->where('path', 'like', 'product/%')->count())->toBe($first['product_images'])
        ->and(DB::table('orders')->min('placed_at'))->toBeLessThan(now()->subDays(40)->toDateTimeString());

    // Ratings are populated on the storefront.
    $this->getJson('/api/v1/products?per_page=100')->assertOk()
        ->assertJsonPath('data.0.id', fn ($id) => $id !== null);
    expect(collect($this->getJson('/api/v1/products?per_page=100')->json('data'))->filter(fn ($p) => ($p['rating']['count'] ?? $p['reviews_count'] ?? 0) > 0)->count())->toBeGreaterThan(3);

    // The dashboard and reports see revenue.
    $token = DB::table('staff')->where('email', 'admin@demo.test')->value('id');
    $admin = Staff::find($token);
    $this->actingAs($admin, 'staff');
    $this->getJson('/api/v1/home')->assertOk();
    $dashboard = $this->getJson('/api/v1/admin/dashboard')->assertOk();
    expect(json_encode($dashboard->json('data')))->toContain('revenue');
    $this->getJson('/api/v1/admin/reports/sales?date_from='.now()->subDays(60)->toDateString().'&date_to='.now()->toDateString())->assertOk();

    // Second run: no error, no duplicates.
    $this->artisan('demo:seed')->assertSuccessful();
    expect($counts())->toBe($first);
});
