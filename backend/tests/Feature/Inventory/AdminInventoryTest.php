<?php

use App\Modules\Catalog\Models\ProductVariant;
use App\Modules\Inventory\Contracts\StockLedger;
use App\Modules\Inventory\Models\Inventory;
use App\Platform\Audit\AuditLog;
use Illuminate\Support\Facades\DB;

/*
| INV-05: admin inventory (list, receive, adjust, threshold, movement history) and the product-delete guard.
*/

const INV = '/api/v1/admin/inventory';

function idem(): array
{
    return ['Idempotency-Key' => (string) str()->uuid()];
}

/** Creates stocked variants (as a product manager), then signs in as the given role. */
function inventoryFixture(array $onHand, string $role = 'inventory-manager', string $slug = 'inv'): array
{
    $ids = stockedVariants($onHand, $slug);
    if ($role !== 'product-manager') {   // stockedVariants already signed in as one
        actingAsStaff($role);
    }

    return $ids;
}

describe('permissions', function () {
    it('refuses anonymous callers', function () {
        $this->getJson(INV)->assertUnauthorized();
        $this->postJson(INV.'/1/restock', [])->assertUnauthorized();
        $this->postJson(INV.'/1/adjust', [])->assertUnauthorized();
        $this->patchJson(INV.'/1', [])->assertUnauthorized();
        $this->getJson(INV.'/1/movements')->assertUnauthorized();
    });

    it('lets a viewer read but not write, and refuses a role with neither permission', function () {
        [$v] = inventoryFixture([5], 'product-manager', 'permview');   // product-manager holds inventory.view only
        $this->getJson(INV)->assertOk();
        $this->getJson(INV."/{$v}/movements")->assertOk();
        $this->postJson(INV."/{$v}/restock", ['quantity' => 1, 'reason' => 'purchase'], idem())->assertForbidden();
        $this->postJson(INV."/{$v}/adjust", ['delta' => 1, 'reason' => 'count'], idem())->assertForbidden();
        $this->patchJson(INV."/{$v}", ['low_stock_threshold' => 2])->assertForbidden();
    });

    it('refuses a role without inventory permissions', function () {
        [$v] = inventoryFixture([5], 'order-manager', 'permnone');
        $this->getJson(INV)->assertForbidden();
        $this->getJson(INV."/{$v}/movements")->assertForbidden();
        $this->postJson(INV."/{$v}/restock", ['quantity' => 1, 'reason' => 'purchase'], idem())->assertForbidden();
    });
});

describe('list', function () {
    it('returns one row per variant with product data, counters and flags', function () {
        [$a, $b] = inventoryFixture([10, 0]);
        app(StockLedger::class)->reserve([$a => 4], 'order', 'O-1');
        $this->patchJson(INV."/{$a}", ['low_stock_threshold' => 6])->assertOk();

        $rows = $this->getJson(INV)->assertOk()->json('data');

        expect($rows)->toHaveCount(2)->and($rows[0])->toMatchArray([
            'variant_id' => $a, 'sku' => 'INV-0', 'product_name_en' => 'Stocked inv', 'product_name_bn' => 'স্টক inv',
            'variant_label_en' => 'V0', 'variant_label_bn' => 'ভি0', 'on_hand' => 10, 'reserved' => 4, 'available' => 6,
            'low_stock_threshold' => 6, 'is_low_stock' => true, 'is_out_of_stock' => false,
        ])->and($rows[0])->toHaveKeys(['product_id', 'thumbnail_url'])
            ->and($rows[1])->toMatchArray(['variant_id' => $b, 'on_hand' => 0, 'available' => 0, 'low_stock_threshold' => null, 'effective_low_stock_threshold' => 5, 'is_low_stock' => true, 'is_out_of_stock' => true]);   // no threshold of its own: the store default (5) applies (INV-06)
    });

    it('filters by text, low stock and out of stock, and paginates', function () {
        [$a, $b, $c] = inventoryFixture([10, 0, 3]);
        $this->patchJson(INV."/{$c}", ['low_stock_threshold' => 5])->assertOk();

        expect(collect($this->getJson(INV.'?q=INV-1')->json('data'))->pluck('variant_id')->all())->toBe([$b])
            ->and(collect($this->getJson(INV.'?q='.urlencode('স্টক'))->json('data'))->pluck('variant_id')->all())->toBe([$a, $b, $c])
            ->and(collect($this->getJson(INV.'?q=zzz')->json('data')))->toBeEmpty()
            ->and(collect($this->getJson(INV.'?low_stock=1')->json('data'))->pluck('variant_id')->all())->toBe([$b, $c])   // b: 0 <= the store default of 5
            ->and(collect($this->getJson(INV.'?out_of_stock=1')->json('data'))->pluck('variant_id')->all())->toBe([$b]);

        $page = $this->getJson(INV.'?per_page=2&page=2')->assertOk()->json();
        expect($page['data'])->toHaveCount(1)->and($page['meta'])->toMatchArray(['current_page' => 2, 'per_page' => 2, 'total' => 3, 'last_page' => 2]);
    });

    it('uses a fixed number of queries', function () {
        inventoryFixture([1], 'super-admin', 'few');
        $count = function () {
            DB::flushQueryLog();
            DB::enableQueryLog();
            test()->getJson(INV.'?per_page=100')->assertOk();

            return count(DB::getQueryLog());
        };
        $count();   // warm-up: the first request also loads the staff's permissions
        $few = $count();

        stockedVariants([1, 2, 3, 4, 5], 'many');
        expect($count())->toBe($few);
    });

    it('hides removed variants', function () {
        [$a, $b] = inventoryFixture([0, 0]);
        ProductVariant::whereKey($b)->delete();

        expect(collect($this->getJson(INV)->json('data'))->pluck('variant_id')->all())->toBe([$a]);
    });
});

describe('receive and adjust', function () {
    it('receives stock, returns the new level, writes the ledger and an audit row', function () {
        [$v] = inventoryFixture([2]);
        $staff = auth('staff')->user();

        $this->postJson(INV."/{$v}/restock", ['quantity' => 8, 'reason' => 'purchase', 'note' => 'PO-77'], idem())
            ->assertOk()->assertJsonPath('data', ['variant_id' => $v, 'on_hand' => 10, 'reserved' => 0, 'available' => 10]);

        $m = DB::table('stock_movements')->where('variant_id', $v)->orderByDesc('id')->first();
        expect($m->type)->toBe('purchase')->and($m->on_hand_delta)->toBe(8)->and($m->staff_id)->toBe($staff->id)->and($m->note)->toBe('PO-77');
        $audit = AuditLog::where('action', 'inventory.restocked')->sole();
        expect($audit->actor_id)->toBe($staff->id)->and($audit->new_values)->toMatchArray(['on_hand' => 10, 'quantity' => 8, 'reason' => 'purchase']);
        assertStockConsistent();
    });

    it('validates a restock', function () {
        [$v] = inventoryFixture([0]);
        foreach ([['quantity' => 0, 'reason' => 'purchase'], ['quantity' => 1, 'reason' => 'return'], ['quantity' => 1], ['reason' => 'opening']] as $body) {
            $this->postJson(INV."/{$v}/restock", $body, idem())->assertStatus(422)->assertJsonPath('code', 'VALIDATION_FAILED');
        }
        $this->postJson(INV."/{$v}/restock", ['quantity' => 3, 'reason' => 'opening'], idem())->assertOk();
    });

    it('requires an idempotency key and replays the same response once', function () {
        [$v] = inventoryFixture([0]);
        $this->postJson(INV."/{$v}/restock", ['quantity' => 3, 'reason' => 'opening'])->assertStatus(400)->assertJsonPath('code', 'IDEMPOTENCY_KEY_REQUIRED');

        $headers = idem();
        $this->postJson(INV."/{$v}/restock", ['quantity' => 3, 'reason' => 'opening'], $headers)->assertOk();
        $this->postJson(INV."/{$v}/restock", ['quantity' => 3, 'reason' => 'opening'], $headers)->assertOk();
        expect((int) DB::table('inventories')->where('variant_id', $v)->value('on_hand'))->toBe(3);
    });

    it('adjusts by a signed delta with a required reason, and audits it', function () {
        [$v] = inventoryFixture([10]);

        $this->postJson(INV."/{$v}/adjust", ['delta' => -3, 'reason' => 'Damaged in storage'], idem())
            ->assertOk()->assertJsonPath('data.on_hand', 7)->assertJsonPath('data.available', 7);
        $this->postJson(INV."/{$v}/adjust", ['delta' => 5, 'reason' => 'Recount'], idem())->assertOk()->assertJsonPath('data.on_hand', 12);

        $this->postJson(INV."/{$v}/adjust", ['delta' => 0, 'reason' => 'nothing'], idem())->assertStatus(422);
        $this->postJson(INV."/{$v}/adjust", ['delta' => 2], idem())->assertStatus(422)->assertJsonPath('code', 'VALIDATION_FAILED');

        $movements = DB::table('stock_movements')->where('variant_id', $v)->where('type', 'adjustment')->orderBy('id')->get();
        expect($movements->pluck('on_hand_delta')->all())->toBe([-3, 5])->and($movements[0]->note)->toBe('Damaged in storage');
        expect(AuditLog::where('action', 'inventory.adjusted')->count())->toBe(2);
        assertStockConsistent();
    });

    it('refuses an adjustment below the reserved quantity', function () {
        [$v] = inventoryFixture([10]);
        app(StockLedger::class)->reserve([$v => 8], 'order', 'O-9');

        $this->postJson(INV."/{$v}/adjust", ['delta' => -3, 'reason' => 'Shrinkage'], idem())
            ->assertStatus(409)->assertJsonPath('code', 'OUT_OF_STOCK')->assertJsonPath('errors.lines.0.available', 2);
        $this->postJson(INV."/{$v}/adjust", ['delta' => -2, 'reason' => 'Shrinkage'], idem())->assertOk()->assertJsonPath('data.available', 0);

        expect(AuditLog::where('action', 'inventory.adjusted')->count())->toBe(1);
        assertStockConsistent();
    });

    it('refuses stock changes for a removed variant or a deleted product, and 404s an unknown one', function () {
        [$removed] = inventoryFixture([0, 0], 'super-admin', 'rem');
        ProductVariant::whereKey($removed)->delete();
        $this->postJson(INV."/{$removed}/restock", ['quantity' => 1, 'reason' => 'purchase'], idem())->assertNotFound()->assertJsonPath('code', 'NOT_FOUND');
        $this->postJson(INV.'/99999/adjust', ['delta' => 1, 'reason' => 'x y z'], idem())->assertNotFound();

        $deleted = stockedVariants([0], 'gone')[0];
        $productId = ProductVariant::query()->whereKey($deleted)->value('product_id');
        DB::table('products')->where('id', $productId)->update(['deleted_at' => now()]);
        $this->postJson(INV."/{$deleted}/restock", ['quantity' => 1, 'reason' => 'purchase'], idem())->assertStatus(409)->assertJsonPath('code', 'VARIANT_NOT_STOCKABLE');
        $this->postJson(INV."/{$deleted}/adjust", ['delta' => 1, 'reason' => 'count'], idem())->assertStatus(409)->assertJsonPath('code', 'VARIANT_NOT_STOCKABLE');
        $this->patchJson(INV."/{$deleted}", ['low_stock_threshold' => 1])->assertStatus(409);
        expect(DB::table('stock_movements')->where('variant_id', $deleted)->count())->toBe(0);
    });

    it('stocks a draft product (it is not on sale yet)', function () {
        [$v] = inventoryFixture([0]);
        DB::table('products')->update(['status' => 'draft']);
        $this->postJson(INV."/{$v}/restock", ['quantity' => 4, 'reason' => 'opening'], idem())->assertOk()->assertJsonPath('data.on_hand', 4);
    });
});

describe('low-stock threshold', function () {
    it('sets, changes and clears it, with an audit row', function () {
        [$v] = inventoryFixture([3]);

        $this->patchJson(INV."/{$v}", ['low_stock_threshold' => 5])->assertOk()->assertJsonPath('data', ['variant_id' => $v, 'low_stock_threshold' => 5]);
        expect(Inventory::where('variant_id', $v)->value('low_stock_threshold'))->toBe(5);
        $this->patchJson(INV."/{$v}", ['low_stock_threshold' => null])->assertOk()->assertJsonPath('data.low_stock_threshold', null);
        $this->patchJson(INV."/{$v}", ['low_stock_threshold' => -1])->assertStatus(422);
        $this->patchJson(INV."/{$v}", [])->assertStatus(422);

        $audits = AuditLog::where('action', 'inventory.threshold_changed')->orderBy('id')->get();
        expect($audits)->toHaveCount(2)->and($audits[0]->old_values)->toBe(['low_stock_threshold' => null])->and($audits[0]->new_values)->toBe(['low_stock_threshold' => 5]);
    });
});

describe('movement history', function () {
    it('lists a variant\'s movements newest first with staff id, paginated', function () {
        [$v, $other] = inventoryFixture([5, 5]);
        $staff = auth('staff')->user();
        $this->postJson(INV."/{$v}/restock", ['quantity' => 2, 'reason' => 'purchase', 'note' => 'PO-1'], idem())->assertOk();
        $this->postJson(INV."/{$v}/adjust", ['delta' => -1, 'reason' => 'Broken'], idem())->assertOk();

        $res = $this->getJson(INV."/{$v}/movements")->assertOk();
        $rows = $res->json('data');
        expect($rows)->toHaveCount(3)->and(array_column($rows, 'type'))->toBe(['adjustment', 'purchase', 'opening'])
            ->and($rows[0])->toMatchArray(['on_hand_delta' => -1, 'reserved_delta' => 0, 'on_hand_after' => 6, 'reserved_after' => 0, 'staff_id' => $staff->id, 'note' => 'Broken'])
            ->and($rows[1])->toMatchArray(['reference_type' => null, 'note' => 'PO-1'])
            ->and($rows[2]['staff_id'])->toBeNull()
            ->and($rows[0])->toHaveKeys(['id', 'reference_id', 'created_at']);
        expect($this->getJson(INV."/{$v}/movements?per_page=2&page=2")->json('data'))->toHaveCount(1);
        expect($this->getJson(INV."/{$other}/movements")->json('data'))->toHaveCount(1);
    });

    it('404s a variant that has no stock record', function () {
        inventoryFixture([1]);
        $this->getJson(INV.'/99999/movements')->assertNotFound();
    });
});

describe('product delete guard', function () {
    it('refuses to delete a product whose variants hold stock, and allows it once stock is zero', function () {
        [$a, $b] = stockedVariants([0, 4], 'guard');   // signed in as product-manager (catalog.manage)
        $productId = ProductVariant::query()->whereKey($a)->value('product_id');

        $this->deleteJson("/api/v1/admin/products/{$productId}")
            ->assertStatus(409)->assertJsonPath('code', 'VARIANT_HAS_STOCK')->assertJsonPath('errors.skus', ['GUARD-1']);
        expect(DB::table('products')->where('id', $productId)->value('deleted_at'))->toBeNull()
            ->and(AuditLog::where('action', 'product.deleted')->count())->toBe(0);

        app(StockLedger::class)->adjust($b, -4, 'Written off');
        $this->deleteJson("/api/v1/admin/products/{$productId}")->assertOk();
        expect(DB::table('products')->where('id', $productId)->value('deleted_at'))->not->toBeNull();
    });

    it('refuses while stock is reserved (reserved is part of on hand)', function () {
        [$v] = stockedVariants([3], 'guardres');
        $productId = ProductVariant::query()->whereKey($v)->value('product_id');
        app(StockLedger::class)->reserve([$v => 3], 'order', 'O-5');

        // Even with nothing available, the reservation keeps the product from being deleted.
        $this->deleteJson("/api/v1/admin/products/{$productId}")->assertStatus(409)->assertJsonPath('code', 'VARIANT_HAS_STOCK');
        expect((int) DB::table('inventories')->where('variant_id', $v)->value('reserved'))->toBe(3);
    });

    it('deletes a product with no stock rows holding anything', function () {
        [$v] = stockedVariants([0], 'guardzero');
        $productId = ProductVariant::query()->whereKey($v)->value('product_id');

        $this->deleteJson("/api/v1/admin/products/{$productId}")->assertOk();
    });
});
