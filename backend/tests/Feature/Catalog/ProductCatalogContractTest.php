<?php

use App\Modules\Catalog\Actions\CreateAttribute;
use App\Modules\Catalog\Actions\CreateCategory;
use App\Modules\Catalog\Actions\CreateProduct;
use App\Modules\Catalog\Contracts\NotSellableReason;
use App\Modules\Catalog\Contracts\ProductCatalog;
use App\Modules\Catalog\Contracts\VariantSnapshot;
use App\Modules\Catalog\Database\Seeders\HouseVendorSeeder;
use App\Modules\Catalog\Models\Product;
use App\Modules\Catalog\Models\ProductImage;
use App\Modules\Catalog\Models\ProductVariant;
use App\Modules\Catalog\Models\Vendor;
use App\Modules\Catalog\Support\PriceResolver;
use App\Platform\Money\Money;
use Illuminate\Support\Facades\DB;

/*
| CAT-08: ProductCatalog::variantsForSale returns plain VariantSnapshot DTOs keyed by variant id.
*/

beforeEach(function () {
    $this->seed(HouseVendorSeeder::class);
    $this->category = app(CreateCategory::class)->handle(['slug' => 'phones', 'name_en' => 'Phones', 'name_bn' => 'ফোন']);
    $color = app(CreateAttribute::class)->handle(['code' => 'color', 'name_en' => 'Color', 'name_bn' => 'রং', 'values' => [
        ['value_en' => 'Red', 'value_bn' => 'লাল'], ['value_en' => 'Blue', 'value_bn' => 'নীল'],
    ]]);
    $size = app(CreateAttribute::class)->handle(['code' => 'size', 'name_en' => 'Size', 'name_bn' => 'সাইজ', 'values' => [
        ['value_en' => 'XL', 'value_bn' => 'এক্সএল'],
    ]]);
    $this->red = $color->values[0]->id;
    $this->blue = $color->values[1]->id;
    $this->xl = $size->values[0]->id;
});

function pcProduct(string $slug = 'shirt', array $overrides = [], ?array $variants = null): Product
{
    $t = test();

    return app(CreateProduct::class)->handle(array_replace([
        'slug' => $slug, 'name_en' => 'Shirt '.$slug, 'name_bn' => 'শার্ট '.$slug, 'category_id' => $t->category->id,
        'status' => 'active', 'cod_allowed' => true, 'weight_grams' => 300,
        'variants' => $variants ?? [
            ['sku' => strtoupper($slug).'-RED-XL', 'regular_price' => 150000, 'selling_price' => 120000, 'purchase_cost' => 80000, 'attribute_value_ids' => [$t->red, $t->xl]],
            ['sku' => strtoupper($slug).'-BLU-XL', 'regular_price' => 150000, 'selling_price' => 130000, 'weight_grams' => 450, 'attribute_value_ids' => [$t->blue, $t->xl]],
        ],
    ], $overrides));
}

function pcCatalog(): ProductCatalog
{
    return app(ProductCatalog::class);
}

it('returns a snapshot with every field, keyed by variant id', function () {
    $product = pcProduct();
    $red = ProductVariant::where('sku', 'SHIRT-RED-XL')->first();
    $blue = ProductVariant::where('sku', 'SHIRT-BLU-XL')->first();

    $result = pcCatalog()->variantsForSale([$red->id, $blue->id]);

    expect(array_keys($result))->toBe([$red->id, $blue->id]);
    $s = $result[$red->id];
    expect($s)->toBeInstanceOf(VariantSnapshot::class)
        ->and($s->variantId)->toBe($red->id)
        ->and($s->productId)->toBe($product->id)
        ->and($s->productSlug)->toBe('shirt')
        ->and($s->sku)->toBe('SHIRT-RED-XL')
        ->and($s->nameEn)->toBe('Shirt shirt')
        ->and($s->nameBn)->toBe('শার্ট shirt')
        ->and($s->variantLabelEn)->toBe('Red / XL')
        ->and($s->variantLabelBn)->toBe('লাল / এক্সএল')
        ->and($s->unitPrice)->toEqual(Money::fromPoisha(120000))
        ->and($s->regularPrice)->toEqual(Money::fromPoisha(150000))
        ->and($s->purchaseCost)->toEqual(Money::fromPoisha(80000))
        ->and($s->weightGrams)->toBe(300)
        ->and($s->codAllowed)->toBeTrue()
        ->and($s->vendorId)->toBe(Vendor::houseId())
        ->and($s->imagePath)->toBeNull()
        ->and($s->sellable)->toBeTrue()
        ->and($s->notSellableReason)->toBeNull()
        ->and($result[$blue->id]->weightGrams)->toBe(450)
        ->and($result[$blue->id]->purchaseCost)->toBeNull();
});

it('builds an empty label for a product without options', function () {
    pcProduct('mug', [], [['sku' => 'MUG', 'regular_price' => 5000, 'selling_price' => 5000]]);
    $id = ProductVariant::where('sku', 'MUG')->value('id');

    $s = pcCatalog()->variantsForSale([$id])[$id];

    expect($s->variantLabelEn)->toBe('')->and($s->variantLabelBn)->toBe('');
});

it('uses the variant image, else the primary product image', function () {
    $product = pcProduct();
    [$red, $blue] = ProductVariant::where('product_id', $product->id)->orderBy('id')->get()->all();

    foreach ([['product/b.jpg', 2, null], ['product/a.jpg', 1, null], ['product/blue.jpg', 3, $blue->id]] as [$path, $order, $variant]) {
        $image = new ProductImage(['variant_id' => $variant, 'path' => $path, 'sort_order' => $order]);
        $image->product_id = $product->id;
        $image->save();
    }

    $result = pcCatalog()->variantsForSale([$red->id, $blue->id]);

    expect($result[$red->id]->imagePath)->toBe('product/a.jpg')
        ->and($result[$blue->id]->imagePath)->toBe('product/blue.jpg');
});

it('flags variants that cannot be bought, with a reason', function () {
    $draft = pcProduct('draft', ['status' => 'draft']);
    $archived = pcProduct('old', ['status' => 'archived']);
    $deleted = pcProduct('gone');
    $inactive = pcProduct('half');
    $live = pcProduct('live');

    ProductVariant::where('sku', 'HALF-BLU-XL')->update(['is_active' => false]);
    $deleted->delete();

    $id = fn (string $sku) => ProductVariant::where('sku', $sku)->value('id');
    $ids = [$id('DRAFT-RED-XL'), $id('OLD-RED-XL'), $id('GONE-RED-XL'), $id('HALF-BLU-XL'), $id('HALF-RED-XL'), $id('LIVE-RED-XL')];
    $result = pcCatalog()->variantsForSale($ids);

    expect($result[$ids[0]]->notSellableReason)->toBe(NotSellableReason::ProductNotActive)
        ->and($result[$ids[1]]->notSellableReason)->toBe(NotSellableReason::ProductNotActive)
        ->and($result[$ids[2]]->notSellableReason)->toBe(NotSellableReason::ProductDeleted)
        ->and($result[$ids[3]]->notSellableReason)->toBe(NotSellableReason::VariantInactive)
        ->and($result[$ids[4]]->sellable)->toBeTrue()
        ->and($result[$ids[5]]->sellable)->toBeTrue()
        ->and(collect($result)->only([$ids[0], $ids[1], $ids[2], $ids[3]])->every(fn ($s) => $s->sellable === false))->toBeTrue();
});

it('leaves out unknown and soft-deleted variants', function () {
    pcProduct();
    $keep = ProductVariant::where('sku', 'SHIRT-RED-XL')->first();
    $removed = ProductVariant::where('sku', 'SHIRT-BLU-XL')->first();
    $removed->delete();

    $result = pcCatalog()->variantsForSale([$keep->id, $removed->id, 999999, $keep->id]);

    expect(array_keys($result))->toBe([$keep->id])
        ->and(pcCatalog()->variantsForSale([]))->toBe([]);
});

it('reads through the price resolver', function () {
    pcProduct();
    $this->app->bind(PriceResolver::class, fn () => new class extends PriceResolver
    {
        public function effectivePrice(ProductVariant $variant): Money
        {
            return Money::fromPoisha(1);
        }
    });
    $id = ProductVariant::where('sku', 'SHIRT-RED-XL')->value('id');

    expect(pcCatalog()->variantsForSale([$id])[$id]->unitPrice)->toEqual(Money::fromPoisha(1));
});

it('runs the same number of queries for 1 and for 20 variants', function () {
    foreach (range(1, 10) as $n) {
        $product = pcProduct("p$n");
        $image = new ProductImage(['path' => "product/p$n.jpg", 'sort_order' => 0]);
        $image->product_id = $product->id;
        $image->save();
    }
    $all = ProductVariant::orderBy('id')->pluck('id')->all();
    expect($all)->toHaveCount(20);

    $count = function (array $ids) {
        DB::flushQueryLog();
        DB::enableQueryLog();
        $result = pcCatalog()->variantsForSale($ids);
        $queries = count(DB::getQueryLog());
        DB::disableQueryLog();

        return [$queries, count($result)];
    };

    [$one, $oneRows] = $count([$all[0]]);
    [$twenty, $twentyRows] = $count($all);

    expect($oneRows)->toBe(1)->and($twentyRows)->toBe(20)->and($twenty)->toBe($one)->and($one)->toBeLessThanOrEqual(4);
});
