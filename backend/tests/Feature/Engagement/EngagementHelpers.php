<?php

require_once __DIR__.'/../Orders/OrderHelpers.php';

use App\Modules\Identity\Models\Customer;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

/** Creates an active product (as staff) and returns [productId, slug]. Staff stay signed in on the staff guard. */
function reviewProduct(string $slug = 'review-phone'): array
{
    stockedVariants([5], $slug);

    return [(int) DB::table('products')->where('slug', $slug)->value('id'), $slug];
}

/** A line of a customer's order in the given order status. Returns the order item id. */
function orderLineFor(Customer $customer, int $productId, string $orderStatus = 'completed'): int
{
    [$orderId] = bareOrder($orderStatus);
    DB::table('orders')->where('id', $orderId)->update(['customer_id' => $customer->id]);

    return (int) DB::table('order_items')->insertGetId([
        'order_id' => $orderId,
        'vendor_order_id' => DB::table('vendor_orders')->where('order_id', $orderId)->value('id'),
        'product_id' => $productId,
        'variant_id' => DB::table('product_variants')->where('product_id', $productId)->value('id'),
        'sku' => 'SKU-'.Str::random(6), 'name_en' => 'Phone', 'name_bn' => 'ফোন', 'variant_label_en' => 'Black', 'variant_label_bn' => 'কালো',
        'quantity' => 1, 'unit_price' => '100.00', 'line_total' => '100.00', 'created_at' => now(), 'updated_at' => now(),
    ]);
}

/** Uploads a review or support image as the signed-in customer and returns its upload id. */
function uploadImage(string $purpose = 'review'): string
{
    return test()->postJson('/api/v1/uploads', ['file' => UploadedFile::fake()->image('p.jpg', 80, 60), 'purpose' => $purpose])
        ->assertCreated()->json('data.id');
}
