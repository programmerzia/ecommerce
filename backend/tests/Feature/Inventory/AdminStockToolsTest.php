<?php

use App\Modules\Identity\Models\Staff;
use App\Modules\Inventory\Models\StockMovement;
use App\Platform\Settings\Settings;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;

/* INV-06 (reduced): store-wide low-stock default, all-variant ledger, bulk adjust, CSV stock import, sort. */

/** Signs in again as the product manager that `stockedVariants()` created. */
function backAsProductManager(): void
{
    test()->actingAs(Staff::query()->where('email', 'product-manager@example.test')->firstOrFail(), 'staff');
}

function stockKey(): array
{
    return ['Idempotency-Key' => (string) str()->uuid()];
}

function stockCsv(string $body, string $name = 'stock.csv'): UploadedFile
{
    return UploadedFile::fake()->createWithContent($name, $body);
}

describe('low stock default threshold', function () {
    it('treats a variant without its own threshold as low at or below the store default', function () {
        [$a, $b, $c] = stockedVariants([20, 4, 0]);
        actingAsStaff('inventory-manager');

        expect(Settings::get('low_stock_default_threshold'))->toBe(5);
        $rows = collect($this->getJson('/api/v1/admin/inventory')->assertOk()->json('data'))->keyBy('variant_id');
        expect($rows[$a]['is_low_stock'])->toBeFalse()->and($rows[$b])->toMatchArray(['is_low_stock' => true, 'effective_low_stock_threshold' => 5, 'low_stock_threshold' => null])
            ->and($rows[$c]['is_low_stock'])->toBeTrue();
        expect(collect($this->getJson('/api/v1/admin/inventory?low_stock=1')->json('data'))->pluck('variant_id')->sort()->values()->all())->toBe([$b, $c]);

        // The variant's own threshold wins; the setting moves the default.
        $this->patchJson("/api/v1/admin/inventory/{$b}", ['low_stock_threshold' => 2])->assertOk();
        expect(collect($this->getJson('/api/v1/admin/inventory?low_stock=1')->json('data'))->pluck('variant_id')->all())->toBe([$c]);
        Settings::set('low_stock_default_threshold', 25);
        expect(collect($this->getJson('/api/v1/admin/inventory?low_stock=1')->json('data'))->pluck('variant_id')->sort()->values()->all())->toBe([$a, $c]);
    });
});

describe('sort', function () {
    it('sorts the stock list and refuses unknown columns', function () {
        [$a, $b, $c] = stockedVariants([7, 3, 9]);
        actingAsStaff('inventory-manager');
        $ids = fn (string $qs) => array_column($this->getJson('/api/v1/admin/inventory'.$qs)->assertOk()->json('data'), 'variant_id');

        expect($ids(''))->toBe([$a, $b, $c])
            ->and($ids('?sort=available'))->toBe([$b, $a, $c])
            ->and($ids('?sort=-on_hand'))->toBe([$c, $a, $b]);
        $this->getJson('/api/v1/admin/inventory?sort=sku')->assertStatus(422)->assertJsonValidationErrors('sort', 'errors');
    });
});

describe('stock movements across variants', function () {
    it('lists the ledger of every variant with filters', function () {
        [$a, $b] = stockedVariants([10, 5]);
        $staff = actingAsStaff('inventory-manager');
        $this->postJson("/api/v1/admin/inventory/{$a}/adjust", ['delta' => -2, 'reason' => 'Damaged shelf'], stockKey())->assertOk();
        $this->postJson("/api/v1/admin/inventory/{$b}/adjust", ['delta' => 1, 'reason' => 'Found one'], stockKey())->assertOk();

        $all = $this->getJson('/api/v1/admin/stock-movements')->assertOk();
        expect($all->json('meta.total'))->toBe(4)
            ->and($all->json('data.0'))->toMatchArray(['variant_id' => $b, 'sku' => 'STOCKED-1', 'type' => 'adjustment', 'on_hand_delta' => 1, 'staff_id' => $staff->id, 'staff_name' => 'Test Staff', 'note' => 'Found one']);

        $count = fn (string $qs) => $this->getJson('/api/v1/admin/stock-movements'.$qs)->assertOk()->json('meta.total');
        expect($count('?type=adjustment'))->toBe(2)->and($count('?type=opening'))->toBe(2)
            ->and($count("?variant_id={$a}"))->toBe(2)->and($count('?sku=STOCKED-1'))->toBe(2)
            ->and($count("?staff_id={$staff->id}"))->toBe(2)->and($count('?staff_id=999999'))->toBe(0)
            ->and($count('?date_from='.now()->addDay()->toDateString()))->toBe(0)
            ->and($count('?date_from='.now()->toDateString().'&date_to='.now()->toDateString()))->toBe(4);
        expect(array_column($this->getJson('/api/v1/admin/stock-movements?type=adjustment&sort=on_hand_delta')->json('data'), 'on_hand_delta'))->toBe([-2, 1]);
        $this->getJson('/api/v1/admin/stock-movements?type=nonsense')->assertStatus(422);
    });

    it('needs inventory.view', function () {
        actingAsStaff('customer-support');
        $this->getJson('/api/v1/admin/stock-movements')->assertForbidden();
    });
});

describe('bulk adjust', function () {
    it('adjusts each variant through the ledger and reports each result', function () {
        [$a, $b] = stockedVariants([10, 2]);
        actingAsStaff('inventory-manager');

        $res = $this->postJson('/api/v1/admin/inventory/bulk-adjust', ['items' => [
            ['variant_id' => $a, 'quantity' => 5, 'reason' => 'Recount'],
            ['variant_id' => $b, 'quantity' => -9, 'reason' => 'Lost'],      // more than on hand
            ['variant_id' => 999999, 'quantity' => 1, 'reason' => 'Ghost'],  // unknown
        ]], stockKey())->assertOk();

        expect($res->json('data'))->toMatchArray(['action' => 'adjust', 'total' => 3, 'succeeded' => 1, 'failed' => 2])
            ->and($res->json('data.results.0'))->toMatchArray(['id' => $a, 'success' => true])
            ->and($res->json('data.results.1'))->toMatchArray(['id' => $b, 'success' => false, 'code' => 'OUT_OF_STOCK'])
            ->and($res->json('data.results.2'))->toMatchArray(['success' => false, 'code' => 'NOT_FOUND']);
        expect(DB::table('inventories')->where('variant_id', $a)->value('on_hand'))->toBe(15)
            ->and(DB::table('inventories')->where('variant_id', $b)->value('on_hand'))->toBe(2)
            ->and(StockMovement::query()->where('variant_id', $a)->where('type', 'adjustment')->count())->toBe(1);
    });

    it('validates the items and needs inventory.adjust and an idempotency key', function () {
        [$a] = stockedVariants([1]);
        actingAsStaff('inventory-manager');
        $this->postJson('/api/v1/admin/inventory/bulk-adjust', ['items' => [['variant_id' => $a, 'quantity' => 0, 'reason' => 'x']]], stockKey())->assertStatus(422);
        $this->postJson('/api/v1/admin/inventory/bulk-adjust', ['items' => []], stockKey())->assertStatus(422);
        $this->postJson('/api/v1/admin/inventory/bulk-adjust', ['items' => [['variant_id' => $a, 'quantity' => 1, 'reason' => 'Fine']]])->assertStatus(400)->assertJsonPath('code', 'IDEMPOTENCY_KEY_REQUIRED');
        backAsProductManager();
        $this->postJson('/api/v1/admin/inventory/bulk-adjust', ['items' => [['variant_id' => $a, 'quantity' => 1, 'reason' => 'Fine']]], stockKey())->assertForbidden();
    });
});

describe('csv import', function () {
    it('checks every row in a dry run and writes nothing', function () {
        [$a, $b] = stockedVariants([10, 4]);
        actingAsStaff('inventory-manager');
        $csv = "sku,quantity\nSTOCKED-0,25\nSTOCKED-1,4\nNOPE-1,3\nSTOCKED-0,1\nSTOCKED-1,abc\n";

        $res = $this->post('/api/v1/admin/inventory/import', ['file' => stockCsv($csv), 'mode' => 'set', 'dry_run' => '1'], stockKey() + ['Accept' => 'application/json'])->assertOk();

        expect($res->json('data'))->toMatchArray(['dry_run' => true, 'mode' => 'set', 'total' => 5, 'valid' => 1, 'unchanged' => 1, 'invalid' => 3, 'applied' => 0])
            ->and($res->json('data.rows.0'))->toMatchArray(['row' => 2, 'sku' => 'STOCKED-0', 'current' => 10, 'new' => 25, 'status' => 'ok'])
            ->and($res->json('data.rows.1'))->toMatchArray(['status' => 'unchanged'])
            ->and($res->json('data.rows.2'))->toMatchArray(['status' => 'error', 'message' => 'No variant has this SKU.'])
            ->and($res->json('data.rows.3')['status'])->toBe('error')->and($res->json('data.rows.4')['status'])->toBe('error');
        expect(DB::table('inventories')->where('variant_id', $a)->value('on_hand'))->toBe(10);
    });

    it('applies set and add through the ledger and keeps the reservation rule', function () {
        [$a, $b] = stockedVariants([10, 4]);
        DB::table('inventories')->where('variant_id', $b)->update(['reserved' => 3]);
        actingAsStaff('inventory-manager');

        $set = $this->post('/api/v1/admin/inventory/import', ['file' => stockCsv("sku,quantity\nstocked-0,25\nSTOCKED-1,1\n"), 'mode' => 'set'], stockKey() + ['Accept' => 'application/json'])->assertOk();
        expect($set->json('data'))->toMatchArray(['applied' => 1, 'invalid' => 1])
            ->and($set->json('data.rows.0.status'))->toBe('applied')
            ->and($set->json('data.rows.1'))->toMatchArray(['status' => 'error', 'code' => 'OUT_OF_STOCK']);
        expect(DB::table('inventories')->where('variant_id', $a)->value('on_hand'))->toBe(25)
            ->and(DB::table('inventories')->where('variant_id', $b)->value('on_hand'))->toBe(4);

        $this->post('/api/v1/admin/inventory/import', ['file' => stockCsv("sku,quantity\nSTOCKED-0,5\n"), 'mode' => 'add'], stockKey() + ['Accept' => 'application/json'])->assertOk()->assertJsonPath('data.applied', 1);
        expect(DB::table('inventories')->where('variant_id', $a)->value('on_hand'))->toBe(30)
            ->and(StockMovement::query()->where('variant_id', $a)->where('type', 'adjustment')->count())->toBe(2);
    });

    it('refuses a file without the columns, a bad mode and a missing permission', function () {
        stockedVariants([1]);
        actingAsStaff('inventory-manager');
        $h = stockKey() + ['Accept' => 'application/json'];
        $this->post('/api/v1/admin/inventory/import', ['file' => stockCsv("code,count\nA,1\n"), 'mode' => 'set'], $h)->assertStatus(422)->assertJsonValidationErrors('file', 'errors');
        $this->post('/api/v1/admin/inventory/import', ['file' => stockCsv("sku,quantity\nA,1\n"), 'mode' => 'multiply'], stockKey() + ['Accept' => 'application/json'])->assertStatus(422)->assertJsonValidationErrors('mode', 'errors');
        backAsProductManager();
        $this->post('/api/v1/admin/inventory/import', ['file' => stockCsv("sku,quantity\nA,1\n"), 'mode' => 'set'], stockKey() + ['Accept' => 'application/json'])->assertForbidden();
    });
});
