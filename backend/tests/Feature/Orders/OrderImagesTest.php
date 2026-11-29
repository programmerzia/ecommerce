<?php

require_once __DIR__.'/../Checkout/CheckoutHelpers.php';

use App\Modules\Identity\Models\Staff;
use App\Modules\Orders\Jobs\CopyOrderItemImages;
use App\Platform\Media\Media;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Queue;
use Illuminate\Support\Facades\Storage;

/*
| ORD-01: an order owns a copy of each item's image, so removing the image in Catalog (which deletes the
| file) leaves past orders intact.
*/

function productImage(int $variantId): string
{
    $path = test()->postJson('/api/v1/admin/uploads', ['file' => UploadedFile::fake()->image('a.jpg', 120, 80), 'purpose' => 'product'])
        ->assertCreated()->json('data.path');
    $productId = DB::table('product_variants')->where('id', $variantId)->value('product_id');
    test()->postJson("/api/v1/admin/products/{$productId}/images", ['path' => $path])->assertCreated();

    return $path;
}

it('copies the item image to an order-owned path that survives the catalogue deleting it', function () {
    Storage::fake('media');
    [$a] = stockedVariants([5]);
    $source = productImage($a);

    $orderId = placeOrderFor(asGuest(), [$a => 1])->assertCreated()->json('data.order.id');

    $path = DB::table('order_items')->value('image_path');
    expect($path)->toBe("orders/{$orderId}/".basename($source));
    Storage::disk('media')->assertExists([$path, Media::thumbnailPath($path)]);

    $productId = DB::table('product_variants')->where('id', $a)->value('product_id');
    test()->actingAs(Staff::query()->first(), 'staff');   // the cart calls reset the guards
    test()->deleteJson("/api/v1/admin/products/{$productId}/images/".DB::table('product_images')->value('id'))->assertOk();

    Storage::disk('media')->assertMissing($source);
    Storage::disk('media')->assertExists($path);
    expect(DB::table('uploads')->where('path', $path)->exists())->toBeFalse();   // never pruned as an upload
});

it('leaves no image path when the source file is already gone, and none for an item without an image', function () {
    Storage::fake('media');
    [$a, $b] = stockedVariants([5, 5]);
    $source = productImage($a);
    Storage::disk('media')->delete($source);

    placeOrderFor(asGuest(), [$a => 1, $b => 1])->assertCreated();

    expect(DB::table('order_items')->orderBy('variant_id')->pluck('image_path')->all())->toBe([null, null]);
});

it('has the order pictures in place as soon as the order is placed, without a queue worker', function () {
    Storage::fake('media');
    Queue::fake();   // nothing queued would ever run
    [$a] = stockedVariants([5]);
    productImage($a);

    placeOrderFor(asGuest(), [$a => 1])->assertCreated();

    $path = DB::table('order_items')->value('image_path');
    Storage::disk('media')->assertExists([$path, Media::thumbnailPath($path)]);
    Queue::assertNotPushed(CopyOrderItemImages::class);
});
