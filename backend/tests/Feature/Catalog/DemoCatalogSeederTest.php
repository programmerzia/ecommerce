<?php

use App\Modules\Catalog\Database\Seeders\DemoCatalogSeeder;
use App\Modules\Catalog\Models\Brand;
use App\Modules\Catalog\Models\Category;
use App\Modules\Catalog\Models\Product;
use App\Modules\Catalog\Models\ProductImage;
use App\Modules\Catalog\Models\ProductVariant;
use App\Platform\Money\Money;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;

beforeEach(fn () => Storage::fake('media'));

it('loads the demo catalogue and is safe to run twice', function () {
    $this->seed(DemoCatalogSeeder::class);
    $counts = fn () => [Product::count(), ProductVariant::count(), Category::count(), Brand::count(), ProductImage::count()];
    $first = $counts();

    $this->seed(DemoCatalogSeeder::class);

    expect($counts())->toBe($first)
        ->and($first[0])->toBe(20)
        ->and($first[1])->toBe(45)
        ->and(Product::where('status', 'active')->count())->toBe(20)
        ->and(Product::whereNotNull('min_price')->count())->toBe(20)
        ->and(ProductImage::count())->toBeGreaterThanOrEqual(20)
        ->and(DB::table('inventories')->where('on_hand', 20)->count())->toBe(45);   // opening stock, once

    $variant = ProductVariant::where('sku', 'SM-S928-TITAN-GRAY-256')->first();
    expect($variant->selling_price)->toEqual(Money::fromPoisha(17299900))
        ->and($variant->regular_price)->toEqual(Money::fromPoisha(18500000));
});

it('refuses to run in production', function () {
    $this->app->detectEnvironment(fn () => 'production');

    expect(fn () => (new DemoCatalogSeeder)->run())->toThrow(RuntimeException::class);
    expect(Product::count())->toBe(0);
});
