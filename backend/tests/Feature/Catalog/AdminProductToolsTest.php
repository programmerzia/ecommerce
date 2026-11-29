<?php

use App\Modules\Catalog\Models\Brand;
use App\Modules\Catalog\Models\Category;
use App\Modules\Catalog\Models\Product;
use App\Modules\Catalog\Models\ProductVariant;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;

/* Admin product tools: SEO fields, duplicate, bulk, filters and sort, CSV export and import (CAT-10). */

const PT = '/api/v1/admin/products';

function toolsCsv(string $body): UploadedFile
{
    return UploadedFile::fake()->createWithContent('products.csv', $body);
}

/** @return array{0: array<string, mixed>, 1: int} the product (admin JSON) and its first variant id */
function toolsProduct(string $slug, array $stock = [10]): array
{
    $ids = stockedVariants($stock, $slug);
    $product = test()->getJson(PT.'/'.DB::table('product_variants')->where('id', $ids[0])->value('product_id'))->assertOk()->json('data');

    return [$product, $ids[0]];
}

describe('SEO fields', function () {
    it('saves Bangla and English meta text and shows it in the admin and public product', function () {
        [$product] = toolsProduct('seo');
        $this->patchJson(PT.'/'.$product['id'], [
            'status' => 'active', 'meta_title_en' => 'Buy the shirt', 'meta_title_bn' => 'শার্ট কিনুন', 'meta_description_en' => 'Cotton shirt', 'meta_description_bn' => 'সুতির শার্ট',
        ])->assertOk()->assertJsonPath('data.meta_title_bn', 'শার্ট কিনুন');

        $admin = $this->getJson(PT.'/'.$product['id'])->json('data');
        expect($admin)->toMatchArray(['meta_title_en' => 'Buy the shirt', 'meta_title_bn' => 'শার্ট কিনুন', 'meta_description_en' => 'Cotton shirt', 'meta_description_bn' => 'সুতির শার্ট']);

        auth()->forgetGuards();
        $public = $this->getJson('/api/v1/products/seo')->assertOk()->json('data');
        expect($public)->toMatchArray(['meta_title_en' => 'Buy the shirt', 'meta_title_bn' => 'শার্ট কিনুন', 'meta_description_bn' => 'সুতির শার্ট', 'meta_title' => 'Buy the shirt']);
    });

    it('refuses over-long text', function () {
        [$product] = toolsProduct('seo2');
        $this->patchJson(PT.'/'.$product['id'], ['meta_description_bn' => str_repeat('অ', 501)])->assertStatus(422)->assertJsonValidationErrors('meta_description_bn', 'errors');
    });
});

describe('duplicate', function () {
    it('makes a draft copy with new slug and SKUs and no stock', function () {
        actingAsStaff('product-manager');
        [$product, $variant] = toolsProduct('shirt', [10, 4]);
        $this->patchJson(PT.'/'.$product['id'], ['status' => 'active', 'is_featured' => true, 'meta_title_en' => 'SEO'])->assertOk();

        $copy = $this->postJson(PT."/{$product['id']}/duplicate")->assertCreated()->json('data');
        $second = $this->postJson(PT."/{$product['id']}/duplicate")->assertCreated()->json('data');

        expect($copy)->toMatchArray(['slug' => 'shirt-copy', 'status' => 'draft', 'is_featured' => false, 'name_en' => $product['name_en'], 'meta_title_en' => 'SEO'])
            ->and(array_column($copy['variants'], 'sku'))->toBe(['SHIRT-0-COPY', 'SHIRT-1-COPY'])
            ->and(array_column($copy['variants'], 'attributes'))->not->toBeEmpty()
            ->and($copy['variants'][0]['selling_price'])->toBe($product['variants'][0]['selling_price'])
            ->and($copy['category']['id'])->toBe($product['category']['id'])
            ->and($second['slug'])->toBe('shirt-copy-2')->and(array_column($second['variants'], 'sku'))->toBe(['SHIRT-0-COPY2', 'SHIRT-1-COPY2']);
        $copyVariantIds = array_column($copy['variants'], 'id');
        expect(DB::table('inventories')->whereIn('variant_id', $copyVariantIds)->sum('on_hand'))->toBe(0)
            ->and(DB::table('inventories')->whereIn('variant_id', $copyVariantIds)->count())->toBe(2)
            ->and(DB::table('audit_logs')->where('action', 'product.created')->count())->toBeGreaterThanOrEqual(3)
            ->and(Product::query()->count())->toBe(3);
    });

    it('needs catalog.manage and a real product', function () {
        $manager = actingAsStaff('product-manager');
        [$product] = toolsProduct('dup');
        actingAsStaff('inventory-manager');
        $this->postJson(PT."/{$product['id']}/duplicate")->assertForbidden();
        $this->actingAs($manager, 'staff');
        $this->postJson(PT.'/99999/duplicate')->assertNotFound();
    });
});

describe('bulk', function () {
    it('activates, deactivates, re-files and deletes many products, reporting each', function () {
        [$a] = toolsProduct('bulk-a', [0]);
        [$b] = toolsProduct('bulk-b', [5]);   // has stock: cannot be deleted
        $brand = Brand::create(['slug' => 'acme', 'name_en' => 'Acme', 'name_bn' => 'একমি']);
        $category = Category::query()->find($this->postJson('/api/v1/admin/categories', ['slug' => 'shirts', 'name_en' => 'Shirts', 'name_bn' => 'শার্ট'])->assertCreated()->json('data.id'));

        $activate = $this->postJson(PT.'/bulk', ['ids' => [$a['id'], $b['id'], 99999], 'action' => 'activate'])->assertOk()->json('data');
        expect($activate)->toMatchArray(['action' => 'activate', 'total' => 3, 'succeeded' => 2, 'failed' => 1])
            ->and($activate['results'][2])->toMatchArray(['id' => 99999, 'success' => false, 'code' => 'NOT_FOUND'])
            ->and(Product::query()->whereIn('id', [$a['id'], $b['id']])->pluck('status')->map->value->unique()->all())->toBe(['active']);

        $this->postJson(PT.'/bulk', ['ids' => [$a['id']], 'action' => 'deactivate'])->assertOk()->assertJsonPath('data.succeeded', 1);
        expect(Product::query()->find($a['id'])->status->value)->toBe('archived');

        $this->postJson(PT.'/bulk', ['ids' => [$a['id'], $b['id']], 'action' => 'set_brand', 'brand_id' => $brand->id])->assertOk()->assertJsonPath('data.succeeded', 2);
        $this->postJson(PT.'/bulk', ['ids' => [$a['id']], 'action' => 'set_category', 'category_id' => $category->id])->assertOk()->assertJsonPath('data.succeeded', 1);
        expect(Product::query()->find($a['id'])->only(['brand_id', 'category_id']))->toBe(['brand_id' => $brand->id, 'category_id' => $category->id]);
        $this->postJson(PT.'/bulk', ['ids' => [$b['id']], 'action' => 'set_brand', 'brand_id' => null])->assertOk();
        expect(Product::query()->find($b['id'])->brand_id)->toBeNull();

        $deleted = $this->postJson(PT.'/bulk', ['ids' => [$a['id'], $b['id']], 'action' => 'delete'])->assertOk()->json('data');
        expect($deleted)->toMatchArray(['succeeded' => 1, 'failed' => 1])->and($deleted['results'][1]['code'])->toBe('VARIANT_HAS_STOCK')
            ->and(Product::query()->whereKey($a['id'])->exists())->toBeFalse()->and(Product::query()->whereKey($b['id'])->exists())->toBeTrue()
            ->and(DB::table('audit_logs')->where('action', 'product.deleted')->count())->toBe(1);
    });

    it('validates the action and its parameters and needs catalog.manage', function (array $body, string $field) {
        actingAsStaff('product-manager');
        $this->postJson(PT.'/bulk', $body)->assertStatus(422)->assertJsonValidationErrors($field, 'errors');
    })->with([
        'unknown action' => [['ids' => [1], 'action' => 'burn'], 'action'],
        'category missing' => [['ids' => [1], 'action' => 'set_category'], 'category_id'],
        'unknown category' => [['ids' => [1], 'action' => 'set_category', 'category_id' => 99999], 'category_id'],
        'too many' => [['ids' => range(1, 101), 'action' => 'activate'], 'ids'],
    ]);

    it('is refused without catalog.manage', function () {
        actingAsStaff('inventory-manager');
        $this->postJson(PT.'/bulk', ['ids' => [1], 'action' => 'activate'])->assertForbidden();
    });
});

describe('list filters and sort', function () {
    it('filters by stock state, price range and featured, and sorts', function () {
        actingAsStaff('product-manager');
        [$full, $fullVariant] = toolsProduct('full', [50]);
        [$low] = toolsProduct('low', [3]);
        [$out] = toolsProduct('out', [0]);
        $this->patchJson(PT.'/'.$full['id'], ['is_featured' => true])->assertOk();
        DB::table('products')->where('id', $low['id'])->update(['min_price' => '900.00', 'max_price' => '900.00']);
        DB::table('products')->where('id', $out['id'])->update(['min_price' => '10.00', 'max_price' => '20.00']);
        $slugs = fn (string $qs) => array_column($this->getJson(PT.$qs)->assertOk()->json('data'), 'slug');

        expect($slugs('?stock=in'))->toBe(['full'])
            ->and($slugs('?stock=low'))->toBe(['low'])
            ->and($slugs('?stock=out'))->toBe(['out'])
            ->and($slugs('?featured=1'))->toBe(['full'])
            ->and($slugs('?featured=0'))->toEqualCanonicalizing(['low', 'out'])
            ->and($slugs('?min_price=50000'))->toEqualCanonicalizing(['full', 'low'])   // 1000.00 and 900.00 reach ৳500
            ->and($slugs('?max_price=3000'))->toBe(['out'])
            ->and($slugs('?min_price=50000&max_price=95000'))->toBe(['low'])
            ->and($slugs('?sort=name_en'))->toBe(['full', 'low', 'out'])
            ->and($slugs('?sort=-min_price'))->toBe(['full', 'low', 'out'])
            ->and($slugs('?sort=min_price'))->toBe(['out', 'low', 'full']);
        $this->getJson(PT.'?stock=plenty')->assertStatus(422);
        $this->getJson(PT.'?sort=vendor_id')->assertStatus(422)->assertJsonValidationErrors('sort', 'errors');
        $this->getJson(PT.'?max_price=100')->assertOk();
    });
});

describe('export', function () {
    it('streams a UTF-8 CSV with a BOM, one row per variant, honouring the filters', function () {
        actingAsStaff('product-manager');
        [$one] = toolsProduct('csv-one', [1, 2]);
        [$two] = toolsProduct('csv-two', [1]);
        $this->patchJson(PT.'/'.$two['id'], ['status' => 'draft'])->assertOk();
        $this->patchJson(PT.'/'.$one['id'], ['name_bn' => 'শার্ট, "লাল"', 'status' => 'active'])->assertOk();

        $res = $this->get(PT.'/export?status=active', ['Accept' => 'text/csv'])->assertOk();
        $body = $res->streamedContent();
        expect($res->headers->get('content-type'))->toContain('text/csv')->and($res->headers->get('content-disposition'))->toContain('products-')
            ->and(substr($body, 0, 3))->toBe("\xEF\xBB\xBF");

        $rows = array_map('str_getcsv', array_filter(explode("\n", substr($body, 3))));
        expect($rows[0])->toBe(['sku', 'slug', 'name_en', 'name_bn', 'category_slug', 'brand_slug', 'regular_price', 'selling_price', 'purchase_cost', 'status'])
            ->and($rows)->toHaveCount(3)
            ->and($rows[1][0])->toBe('CSV-ONE-0')->and($rows[1][3])->toBe('শার্ট, "লাল"')->and($rows[1][4])->toBe('stock-test')->and($rows[1][6])->toBe('1000.00')->and($rows[1][9])->toBe('active');

        $all = $this->get(PT.'/export', ['Accept' => 'text/csv'])->assertOk()->streamedContent();
        expect(count(array_filter(explode("\n", $all))))->toBe(4);
    });

    it('needs catalog.view', function () {
        actingAsStaff('customer-support');
        $this->get(PT.'/export', ['Accept' => 'text/csv'])->assertForbidden();
    });
});

describe('import', function () {
    it('reports every row in a dry run without writing', function () {
        actingAsStaff('product-manager');
        [$existing, $variant] = toolsProduct('imp', [7]);
        Brand::create(['slug' => 'acme', 'name_en' => 'Acme', 'name_bn' => 'একমি']);
        $csv = "sku,slug,name_en,name_bn,category_slug,brand_slug,regular_price,selling_price,purchase_cost,status\n"
            .'IMP-0,,Renamed,নতুন নাম,stock-test,acme,1200,1100.50,800,active'."\n"          // update
            .'NEW-1,new-one,New product,নতুন পণ্য,stock-test,,500,450,300,'."\n"             // create
            .'NEW-2,,,নাম,stock-test,,500,450,,'."\n"                                        // missing name_en
            .'NEW-3,,N,ন,nope,,500,450,,'."\n"                                               // unknown category
            .'NEW-4,,N,ন,stock-test,,100,200,,'."\n"                                         // selling > regular
            .'NEW-1,,N,ন,stock-test,,100,100,,'."\n"                                         // duplicate in file
            .'IMP-0,,,,,,abc,,,'."\n";                                                       // bad price (and duplicate)

        $res = $this->post(PT.'/import', ['file' => toolsCsv($csv), 'dry_run' => '1'], ['Accept' => 'application/json'])->assertOk();

        expect($res->json('data'))->toMatchArray(['dry_run' => true, 'total' => 7, 'valid' => 2, 'invalid' => 5, 'to_create' => 1, 'to_update' => 1, 'applied' => 0])
            ->and($res->json('data.rows.0'))->toMatchArray(['row' => 2, 'sku' => 'IMP-0', 'action' => 'update', 'status' => 'ok'])
            ->and($res->json('data.rows.1'))->toMatchArray(['action' => 'create', 'status' => 'ok'])
            ->and($res->json('data.rows.2')['message'])->toContain('name_en')
            ->and($res->json('data.rows.3')['message'])->toBe('Unknown category slug.')
            ->and($res->json('data.rows.4')['status'])->toBe('error')
            ->and($res->json('data.rows.5')['message'])->toContain('twice');
        expect(Product::query()->count())->toBe(1)->and(Product::query()->first()->name_en)->not->toBe('Renamed');
    });

    it('creates and updates by SKU and leaves stock alone', function () {
        actingAsStaff('product-manager');
        [$existing, $variant] = toolsProduct('imp', [7]);
        Brand::create(['slug' => 'acme', 'name_en' => 'Acme', 'name_bn' => 'একমি']);
        $csv = "\xEF\xBB\xBFsku,slug,name_en,name_bn,category_slug,brand_slug,regular_price,selling_price,purchase_cost,status\n"
            .'imp-0,,Renamed,নতুন নাম,stock-test,acme,1200,1100.50,800,active'."\n"
            .'NEW-1,new-one,New product,নতুন পণ্য,stock-test,,500,450,300,'."\n"
            .'NEW-2,,N,ন,nope,,500,450,,'."\n";

        $res = $this->post(PT.'/import', ['file' => toolsCsv($csv)], ['Accept' => 'application/json'])->assertOk();

        expect($res->json('data'))->toMatchArray(['dry_run' => false, 'applied' => 2, 'invalid' => 1])
            ->and(array_column($res->json('data.rows'), 'status'))->toBe(['applied', 'applied', 'error']);
        $updated = Product::query()->find($existing['id']);
        $v = ProductVariant::query()->find($variant);
        expect($updated->name_en)->toBe('Renamed')->and($updated->name_bn)->toBe('নতুন নাম')->and($updated->status->value)->toBe('active')->and($updated->brand_id)->toBe(Brand::query()->value('id'))
            ->and($v->regular_price->poisha)->toBe(120000)->and($v->selling_price->poisha)->toBe(110050)->and($v->purchase_cost->poisha)->toBe(80000)
            ->and(DB::table('inventories')->where('variant_id', $variant)->value('on_hand'))->toBe(7);
        $new = Product::query()->where('slug', 'new-one')->first();
        expect($new->status->value)->toBe('draft')->and($new->variants()->count())->toBe(1)
            ->and(DB::table('inventories')->whereIn('variant_id', $new->variants()->pluck('id'))->sum('on_hand'))->toBe(0)
            ->and($new->variants()->first()->sku)->toBe('NEW-1');

        // Importing the same file again changes nothing new: the existing SKUs are updates now.
        $again = $this->post(PT.'/import', ['file' => toolsCsv($csv)], ['Accept' => 'application/json'])->assertOk();
        expect(array_column($again->json('data.rows'), 'action'))->toBe(['update', 'update', 'create'])->and(Product::query()->count())->toBe(2);
    });

    it('refuses a file without a sku column and needs catalog.manage', function () {
        actingAsStaff('product-manager');
        $this->post(PT.'/import', ['file' => toolsCsv("name\nx\n")], ['Accept' => 'application/json'])->assertStatus(422)->assertJsonValidationErrors('file', 'errors');
        $this->post(PT.'/import', [], ['Accept' => 'application/json'])->assertStatus(422);
        actingAsStaff('inventory-manager');
        $this->post(PT.'/import', ['file' => toolsCsv("sku\nA\n")], ['Accept' => 'application/json'])->assertForbidden();
    });
});
