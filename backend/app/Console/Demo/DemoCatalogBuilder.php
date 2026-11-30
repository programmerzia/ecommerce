<?php

namespace App\Console\Demo;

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
use App\Platform\Http\ApiException;
use Illuminate\Support\Carbon;
use Illuminate\Support\Str;

/** Builds the demo catalogue through the catalogue Actions and the inventory ledger. Safe to run twice: everything is found by slug first. */
final class DemoCatalogBuilder
{
    private const ATTRIBUTES = ['color' => ['Color', 'রং'], 'size' => ['Size', 'সাইজ'], 'storage' => ['Storage / Configuration', 'স্টোরেজ / কনফিগারেশন']];

    /** @var array<string, int> sub slug => category id */
    public array $categoryIds = [];

    /** @var array<string, string> sub slug => top slug */
    private array $topOf = [];

    /** @var array<string, int> */
    private array $brandIds = [];

    /** @var array<string, int> "code|value" => id */
    private array $values = [];

    public int $created = 0;

    public int $withPhotos = 0;

    /** @param  string  $photosDir  optional folder of real photos: <product-slug>/1.jpg, 2.jpg ... (jpg, png or webp) */
    public function __construct(private DemoImages $images, private string $photosDir = '') {}

    public function build(): void
    {
        $this->categories();
        $this->brands();
        $this->products();
    }

    private function categories(): void
    {
        $i = 0;
        foreach (DemoCatalogData::CATEGORIES as $topSlug => [$en, $bn, $subs, $blurbEn]) {
            $top = $this->category($topSlug, $en, $bn, null, $topSlug, $i++, $blurbEn);
            $this->categoryIds[$topSlug] = $top->id;
            $j = 0;
            foreach ($subs as $subSlug => [$subEn, $subBn]) {
                $this->categoryIds[$subSlug] = $this->category($subSlug, $subEn, $subBn, $top->id, $topSlug, $j++, $blurbEn)->id;
                $this->topOf[$subSlug] = $topSlug;
            }
        }
    }

    private function category(string $slug, string $en, string $bn, ?int $parent, string $palette, int $order, string $blurb): Category
    {
        $existing = Category::query()->where('slug', $slug)->first();
        if ($existing !== null) {
            return $existing;
        }

        return app(CreateCategory::class)->handle([
            'parent_id' => $parent, 'slug' => $slug, 'name_en' => $en, 'name_bn' => $bn, 'sort_order' => $order,
            'image_path' => $this->categoryPhoto($slug) ?? $this->images->category(DemoImages::palette($palette), $en)->path,
            'meta_title' => $en.' | Vivacom Shop', 'meta_description' => 'Shop '.$en.' online in Bangladesh. '.$blurb,
        ]);
    }

    private function brands(): void
    {
        $i = 0;
        foreach (DemoCatalogData::BRANDS as $name => $bn) {
            $slug = Str::slug($name);
            $brand = Brand::query()->where('slug', $slug)->first()
                ?? app(CreateBrand::class)->handle(['slug' => $slug, 'name_en' => $name, 'name_bn' => $bn, 'logo_path' => $this->images->brand($name, $i)->path]);
            $this->brandIds[$name] = $brand->id;
            $i++;
        }
    }

    private function products(): void
    {
        $list = DemoCatalogData::products();
        $total = count($list);
        $base = now();

        foreach ($list as $index => [$sub, $brand, $en, $bn, $regular, $off, $options, $flags]) {
            $slug = Str::slug($en);
            if (Product::withTrashed()->where('slug', $slug)->exists()) {
                continue;
            }

            // The newest products appear in "new arrivals"; the rest were added about two months ago, a few hours apart.
            Carbon::setTestNow($index >= $total - 8 ? $base->copy()->subDays(2 + ($total - $index))->setTime(11, 0) : $base->copy()->subDays(60)->addMinutes($index * 45));

            $top = $this->topOf[$sub];
            $blurb = DemoCatalogData::CATEGORIES[$top];
            $variants = $this->variants($index, $regular, $off, $options);
            try {
                $product = app(CreateProduct::class)->handle([
                    'slug' => $slug, 'name_en' => $en, 'name_bn' => $bn,
                    'category_id' => $this->categoryIds[$sub], 'brand_id' => $this->brandIds[$brand],
                    'short_description_en' => "{$en}: genuine {$brand} product with warranty and cash on delivery.",
                    'short_description_bn' => "{$bn}: ওয়ারেন্টিসহ আসল পণ্য, ক্যাশ অন ডেলিভারি সুবিধা।",
                    'description_en' => "<p><strong>{$en}</strong> by {$brand}. {$blurb[3]}</p><ul><li>100% authentic, sourced from authorised distributors</li><li>Cash on delivery available</li><li>7-day return on eligible items</li></ul>",
                    'description_bn' => "<p>{$bn}</p>",
                    'status' => 'active', 'is_featured' => str_contains($flags, 'f'), 'cod_allowed' => true,
                    'weight_grams' => match ($top) {
                        'laptops-computers', 'tv-home-appliances' => 2500, 'mobiles-tablets', 'audio-wearables' => 300, default => 450,
                    },
                    'meta_title_en' => "{$en} price in Bangladesh | Vivacom Shop", 'meta_title_bn' => "{$bn} এর দাম | ভিভাকম শপ",
                    'meta_description_en' => "Buy {$en} online at the best price in Bangladesh. Official warranty, cash on delivery and fast delivery.",
                    'meta_description_bn' => "বাংলাদেশে সেরা দামে {$bn} কিনুন অনলাইনে। অফিশিয়াল ওয়ারেন্টি, ক্যাশ অন ডেলিভারি ও দ্রুত ডেলিভারি।",
                    'variants' => $variants,
                ]);
            } catch (ApiException $e) {
                throw new \RuntimeException("Product {$en}: ".json_encode($e->errors ?? $e->getMessage()));
            }
            $product->refresh();
            $this->descriptionBn($product, $bn, $blurb[4]);

            $photos = $this->photos($slug);
            if ($photos !== []) {
                $this->withPhotos++;
                foreach ($photos as $file) {
                    $upload = $this->images->photo($file);
                    app(AddProductImage::class)->handle($product, ['path' => $upload->path, 'alt_en' => $en, 'alt_bn' => $bn]);
                }
            } else {
                // No photo folder for this product: fall back to drawn placeholder cards.
                $imageCount = 2 + ($index % 2);
                for ($n = 0; $n < $imageCount; $n++) {
                    $upload = $this->images->product(DemoImages::palette($top), $brand, $en, $n);
                    app(AddProductImage::class)->handle($product, ['path' => $upload->path, 'alt_en' => $en, 'alt_bn' => $bn]);
                }
            }

            if (! str_contains($flags, 'o')) {
                foreach ($product->variants as $variant) {
                    $qty = str_contains($flags, 'l') ? 3 : 15 + (crc32($variant->sku) % 40);
                    app(StockLedger::class)->restock($variant->id, $qty, RestockReason::Opening, note: 'Opening stock');
                }
            }
            $this->created++;
        }
        Carbon::setTestNow();
    }

    /** A stored copy of the first photo of the first product in the category (or in one of its sub-categories), if there is one. */
    public function categoryPhoto(string $slug): ?string
    {
        $subs = array_keys(DemoCatalogData::CATEGORIES[$slug][2] ?? [$slug => true]);
        foreach (DemoCatalogData::products() as $row) {
            if (in_array($row[0], $subs, true) && ($photos = $this->photos(Str::slug($row[2]))) !== []) {
                return $this->images->photo($photos[0], 'category')->path;
            }
        }

        return null;
    }

    /** @return list<string> up to four photo files for the product, in name order */
    private function photos(string $slug): array
    {
        if ($this->photosDir === '' || ! is_dir("{$this->photosDir}/{$slug}")) {
            return [];
        }
        $files = glob("{$this->photosDir}/{$slug}/*.{jpg,jpeg,png,webp}", GLOB_BRACE) ?: [];
        sort($files, SORT_NATURAL);

        return array_slice($files, 0, 4);
    }

    private function descriptionBn(Product $product, string $bn, string $blurbBn): void
    {
        $product->forceFill(['description_bn' => "<p><strong>{$bn}</strong>। {$blurbBn}</p><ul><li>১০০% আসল পণ্য, অনুমোদিত ডিস্ট্রিবিউটর থেকে সংগৃহীত</li><li>ক্যাশ অন ডেলিভারি সুবিধা</li><li>যোগ্য পণ্যে ৭ দিনের রিটার্ন</li></ul>"])->save();
    }

    /** @return list<array<string, mixed>> */
    private function variants(int $index, int $regular, int $off, array $options): array
    {
        // Cross product of the option lists; each entry is [attribute values..., price step].
        $combos = [[[], 0]];
        foreach ($options as $code => $values) {
            $next = [];
            foreach ($combos as [$picked, $step]) {
                $isList = array_is_list($values);
                foreach ($values as $key => $value) {
                    [$label, $delta] = $isList ? [(string) $value, 0] : [(string) $key, $value];
                    $next[] = [$picked + [$code => $label], $step + $delta];
                }
            }
            $combos = $next;
        }

        $out = [];
        foreach ($combos as $n => [$picked, $step]) {
            $price = $regular + $step;
            $selling = $off > 0 ? max(1, intdiv($price * (100 - $off), 1000) * 10) : $price;
            $out[] = [
                'sku' => sprintf('VS-%03d-%02d', $index + 1, $n + 1),
                'regular_price' => $price * 100,
                'selling_price' => $selling * 100,
                'purchase_cost' => intdiv($selling * 78, 100) * 100,
                'is_default' => $n === 0,
                'attribute_value_ids' => array_map(fn ($code, $label) => $this->value($code, $label), array_keys($picked), array_values($picked)),
            ];
        }

        return $out;
    }

    private function value(string $code, string $label): int
    {
        $key = $code.'|'.$label;
        if (isset($this->values[$key])) {
            return $this->values[$key];
        }

        $attribute = Attribute::query()->where('code', $code)->first()
            ?? app(CreateAttribute::class)->handle(['code' => $code, 'name_en' => self::ATTRIBUTES[$code][0], 'name_bn' => self::ATTRIBUTES[$code][1], 'display_type' => 'text']);
        $bn = $code === 'color' ? (DemoCatalogData::COLOURS[$label] ?? $label) : $label;
        $value = $attribute->values()->where('value_en', $label)->first()
            ?? app(CreateAttributeValue::class)->handle($attribute, ['value_en' => $label, 'value_bn' => $bn]);

        return $this->values[$key] = $value->id;
    }
}
