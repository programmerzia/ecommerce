<?php

use App\Modules\Catalog\Database\Seeders\HouseVendorSeeder;
use App\Modules\Catalog\Models\Category;
use App\Modules\Identity\Database\Seeders\RolesAndPermissionsSeeder;
use App\Modules\Identity\Models\Customer;
use App\Modules\Identity\Models\Staff;
use App\Modules\Inventory\Contracts\RestockReason;
use App\Modules\Inventory\Contracts\StockLedger;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

pest()->extend(TestCase::class)->use(RefreshDatabase::class)->in('Feature');

/*
| Shared helpers. Use these instead of hand-building users in each test.
*/

/** Acts as a signed-in customer and returns the model. */
function actingAsCustomer(array $attributes = []): Customer
{
    $customer = Customer::create($attributes + ['phone' => '8801711223344', 'name' => 'Test Customer']);
    test()->actingAs($customer, 'customer');

    return $customer;
}

/**
 * Acts as a staff member holding the given role (seeds roles on first use).
 * Pass null for a staff member with no role, to test that a route refuses them.
 */
function actingAsStaff(?string $role = 'super-admin'): Staff
{
    test()->seed(RolesAndPermissionsSeeder::class);

    $staff = Staff::create(['name' => 'Test Staff', 'email' => ($role ?? 'no-role').'@example.test', 'password' => 'secret-password']);

    if ($role !== null) {
        $staff->assignRole($role);
    }

    test()->actingAs($staff, 'staff');

    return $staff;
}

/**
 * Creates one active product with one variant per entry of `$onHand` (through the admin API, as a
 * product manager) and gives each variant that opening stock. Returns the variant ids in order.
 *
 * @param  list<int>  $onHand
 * @return list<int>
 */
function stockedVariants(array $onHand, string $slug = 'stocked'): array
{
    test()->seed(HouseVendorSeeder::class);
    if (! test()->isAuthenticated('staff')) {
        actingAsStaff('product-manager');
    }

    $category = Category::firstWhere('slug', 'stock-test')?->id
        ?? test()->postJson('/api/v1/admin/categories', ['slug' => 'stock-test', 'name_en' => 'Stock', 'name_bn' => 'স্টক'])->assertCreated()->json('data.id');
    $attribute = test()->postJson('/api/v1/admin/attributes', [
        'code' => 'stk_'.str_replace('-', '_', $slug), 'name_en' => 'Option', 'name_bn' => 'অপশন', 'display_type' => 'text',
        'values' => array_map(fn ($i) => ['value_en' => "V{$i}", 'value_bn' => "ভি{$i}"], array_keys($onHand)),
    ])->assertCreated()->json('data.values');

    $product = test()->postJson('/api/v1/admin/products', [
        'slug' => $slug, 'name_en' => 'Stocked '.$slug, 'name_bn' => 'স্টক '.$slug, 'category_id' => $category, 'status' => 'active',
        'variants' => array_map(fn ($i) => [
            'sku' => strtoupper($slug)."-{$i}", 'regular_price' => 100000, 'selling_price' => 100000, 'attribute_value_ids' => [$attribute[$i]['id']],
        ], array_keys($onHand)),
    ])->assertCreated()->json('data');

    $ids = array_column($product['variants'], 'id');
    foreach ($ids as $i => $id) {
        if ($onHand[$i] > 0) {
            app(StockLedger::class)->restock($id, $onHand[$i], RestockReason::Opening);
        }
    }

    return $ids;
}

/**
 * Asserts the ledger invariants for every counter row: 0 <= reserved <= on_hand, the movement deltas
 * add up to each counter, and the active reservations add up to `reserved`.
 */
function assertStockConsistent(): void
{
    foreach (DB::table('inventories')->get() as $row) {
        $sums = DB::table('stock_movements')->where('variant_id', $row->variant_id)->where('location_id', $row->location_id)
            ->selectRaw('coalesce(sum(on_hand_delta), 0) as on_hand, coalesce(sum(reserved_delta), 0) as reserved')->first();
        $active = (int) DB::table('stock_reservations')->where('variant_id', $row->variant_id)->where('location_id', $row->location_id)
            ->where('status', 'active')->sum('quantity');

        expect((int) $row->reserved)->toBeLessThanOrEqual((int) $row->on_hand, "variant {$row->variant_id}")
            ->and((int) $sums->on_hand)->toBe((int) $row->on_hand, "on_hand ledger of variant {$row->variant_id}")
            ->and((int) $sums->reserved)->toBe((int) $row->reserved, "reserved ledger of variant {$row->variant_id}")
            ->and($active)->toBe((int) $row->reserved, "active reservations of variant {$row->variant_id}");
    }
}
