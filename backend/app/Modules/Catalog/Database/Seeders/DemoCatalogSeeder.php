<?php

namespace App\Modules\Catalog\Database\Seeders;

use App\Modules\Catalog\Actions\AddProductImage;
use App\Modules\Catalog\Actions\CreateAttribute;
use App\Modules\Catalog\Actions\CreateAttributeValue;
use App\Modules\Catalog\Actions\CreateBrand;
use App\Modules\Catalog\Actions\CreateCategory;
use App\Modules\Catalog\Actions\CreateProduct;
use App\Modules\Catalog\Models\Attribute;
use App\Modules\Catalog\Models\Brand;
use App\Modules\Catalog\Models\Category;
use App\Modules\Catalog\Models\Product;
use App\Modules\Inventory\Contracts\RestockReason;
use App\Modules\Inventory\Contracts\StockLedger;
use App\Platform\Media\StoreImage;
use App\Platform\Money\Money;
use Illuminate\Database\Seeder;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Str;
use RuntimeException;

/**
 * Loads the storefront's demo catalogue (converted once from frontend/src/data/mock-products.ts into
 * demo-catalog.json next to this file) through the real Actions. NOT part of DatabaseSeeder:
 *
 *     php artisan db:seed --class='App\Modules\Catalog\Database\Seeders\DemoCatalogSeeder'
 *
 * Safe to re-run: categories, brands, attributes and values are found by slug/code/name, and a
 * product whose slug exists (even removed) is skipped. Refuses to run in production.
 *
 * Images: the mock's remote photo URLs cannot be used (product_images.path must be a stored upload and
 * seeding must work offline), so each product gets generated placeholder JPEGs through StoreImage.
 * Stock: every new variant gets an opening stock of DEMO_STOCK units through Inventory's StockLedger,
 * so the storefront shows products in stock.
 */
class DemoCatalogSeeder extends Seeder
{
    private const DEMO_STOCK = 20;

    private const ATTRIBUTES = [
        'color' => ['Color', 'রং', 'text'],
        'size' => ['Size', 'সাইজ', 'text'],
        'storage' => ['Storage', 'স্টোরেজ', 'text'],
    ];

    /** @var array<string, Category> */
    private array $categories = [];

    /** @var array<string, Brand> */
    private array $brands = [];

    /** @var array<string, Attribute> */
    private array $attributes = [];

    /** @var array<string, int> "code|value" => attribute value id */
    private array $values = [];

    public function run(): void
    {
        if (app()->environment('production')) {
            throw new RuntimeException('DemoCatalogSeeder must not run in production.');
        }

        $this->call(HouseVendorSeeder::class);

        $data = json_decode((string) file_get_contents(__DIR__.'/demo-catalog.json'), true, flags: JSON_THROW_ON_ERROR);
        $created = 0;

        foreach ($data['products'] as $item) {
            if (Product::withTrashed()->where('slug', $item['slug'])->exists()) {
                continue;
            }

            $product = app(CreateProduct::class)->handle([
                'slug' => $item['slug'],
                'name_en' => $item['name_en'],
                'name_bn' => $item['name_bn'],
                'category_id' => $this->category($item)->id,
                'brand_id' => $this->brand($item['brand'])->id,
                'description_en' => $item['description_en'],
                'description_bn' => $item['description_bn'],
                'status' => 'active',
                'is_featured' => $item['featured'],
                'cod_allowed' => true,
                'variants' => array_map(fn (array $v) => [
                    'sku' => $v['sku'],
                    'regular_price' => Money::fromDecimal((string) $v['regular_price_taka'])->poisha,
                    'selling_price' => Money::fromDecimal((string) $v['selling_price_taka'])->poisha,
                    'attribute_value_ids' => $this->valueIds($v),
                ], $item['variants']),
            ]);

            $this->images($product, $item['image_count']);
            foreach ($product->variants as $variant) {
                app(StockLedger::class)->restock($variant->id, self::DEMO_STOCK, RestockReason::Opening, note: 'Demo catalogue');
            }
            $created++;
        }

        $this->command?->info("Demo catalogue: {$created} new product(s), ".count($data['products']).' in the file.');
    }

    private function category(array $item): Category
    {
        $slug = Str::slug($item['category_en']);

        return $this->categories[$slug] ??= Category::where('slug', $slug)->first()
            ?? app(CreateCategory::class)->handle(['slug' => $slug, 'name_en' => $item['category_en'], 'name_bn' => $item['category_bn']]);
    }

    private function brand(string $name): Brand
    {
        $slug = Str::slug($name);

        // The mock has no Bangla brand names; the Latin brand name is used for both languages.
        return $this->brands[$slug] ??= Brand::where('slug', $slug)->first()
            ?? app(CreateBrand::class)->handle(['slug' => $slug, 'name_en' => $name, 'name_bn' => $name]);
    }

    /** @return list<int> */
    private function valueIds(array $variant): array
    {
        $ids = [];
        foreach (array_keys(self::ATTRIBUTES) as $code) {
            if (isset($variant[$code])) {
                $ids[] = $this->value($code, $variant[$code]);
            }
        }

        return $ids;
    }

    private function value(string $code, string $text): int
    {
        $key = $code.'|'.$text;
        if (isset($this->values[$key])) {
            return $this->values[$key];
        }

        $attribute = $this->attributes[$code] ??= Attribute::where('code', $code)->first()
            ?? app(CreateAttribute::class)->handle([
                'code' => $code, 'name_en' => self::ATTRIBUTES[$code][0], 'name_bn' => self::ATTRIBUTES[$code][1], 'display_type' => self::ATTRIBUTES[$code][2],
            ]);

        $value = $attribute->values()->where('value_en', $text)->first()
            ?? app(CreateAttributeValue::class)->handle($attribute, ['value_en' => $text, 'value_bn' => $text]);

        return $this->values[$key] = $value->id;
    }

    /** Generated placeholder photos: a flat colour taken from the slug, with the product's initial. */
    private function images(Product $product, int $count): void
    {
        $store = app(StoreImage::class);
        $hash = md5($product->slug);

        for ($i = 0; $i < max(1, $count); $i++) {
            $image = imagecreatetruecolor(800, 800);
            $r = 90 + hexdec(substr($hash, $i * 2, 2)) % 120;
            $g = 90 + hexdec(substr($hash, 6 + $i * 2, 2)) % 120;
            $b = 90 + hexdec(substr($hash, 12 + $i * 2, 2)) % 120;
            imagefill($image, 0, 0, (int) imagecolorallocate($image, $r, $g, $b));
            imagestring($image, 5, 24, 24, Str::limit($product->name_en, 60, ''), (int) imagecolorallocate($image, 255, 255, 255));

            $file = tempnam(sys_get_temp_dir(), 'demo');
            imagejpeg($image, $file, 80);
            $upload = $store->handle(new UploadedFile($file, $product->slug.'.jpg', 'image/jpeg', null, true), 'product');
            @unlink($file);

            app(AddProductImage::class)->handle($product, [
                'path' => $upload->path,
                'alt_en' => $product->name_en,
                'alt_bn' => $product->name_bn,
            ]);
        }
    }
}
