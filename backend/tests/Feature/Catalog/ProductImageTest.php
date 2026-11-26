<?php

use App\Modules\Catalog\Database\Seeders\HouseVendorSeeder;
use App\Platform\Media\Media;
use App\Platform\Media\Upload;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;

/*
| CAT-04: images come from POST /admin/uploads, are attached on save, ordered (the first is primary),
| optionally tied to a variant, and their files are removed when replaced or deleted.
*/

beforeEach(function () {
    Storage::fake('media');
    $this->seed(HouseVendorSeeder::class);
    actingAsStaff('product-manager');

    $category = $this->postJson('/api/v1/admin/categories', ['slug' => 'audio', 'name_en' => 'Audio', 'name_bn' => 'অডিও'])->json('data.id');
    $this->product = $this->postJson('/api/v1/admin/products', [
        'slug' => 'xm5', 'name_en' => 'XM5', 'name_bn' => 'এক্সএম৫', 'category_id' => $category,
        'variants' => [['sku' => 'XM5-1', 'regular_price' => 4200000, 'selling_price' => 3699000]],
    ])->assertCreated()->json('data');
});

function piUpload(int $width = 120, int $height = 80): string
{
    return test()->postJson('/api/v1/admin/uploads', ['file' => UploadedFile::fake()->image('a.jpg', $width, $height), 'purpose' => 'product'])
        ->assertCreated()->json('data.path');
}

it('adds uploaded images, attaches them and returns full URLs with one primary', function () {
    $first = piUpload();
    $second = piUpload();
    $url = "/api/v1/admin/products/{$this->product['id']}/images";

    $this->postJson($url, ['path' => $first, 'alt_en' => 'Front'])->assertCreated();
    $gallery = $this->postJson($url, ['path' => $second, 'variant_id' => $this->product['variants'][0]['id']])->assertCreated()->json('data');

    expect(array_column($gallery, 'path'))->toBe([$first, $second])
        ->and(array_column($gallery, 'is_primary'))->toBe([true, false])
        ->and($gallery[0]['url'])->toBe(Media::url($first))
        ->and($gallery[0]['thumbnail_url'])->toBe(Media::url(Media::thumbnailPath($first)))
        ->and($gallery[1]['variant_id'])->toBe($this->product['variants'][0]['id'])
        ->and(Upload::whereNull('attached_at')->count())->toBe(0);

    $this->getJson("/api/v1/admin/products/{$this->product['id']}")->assertJsonPath('data.images.0.path', $first);

    // Reorder: the new first image becomes the primary one.
    $ids = array_column($gallery, 'id');
    $reordered = $this->putJson("{$url}/reorder", ['ids' => array_reverse($ids)])->assertOk()->json('data');
    expect(array_column($reordered, 'path'))->toBe([$second, $first])->and($reordered[0]['is_primary'])->toBeTrue();

    $this->putJson("{$url}/reorder", ['ids' => [$ids[0]]])->assertStatus(422)->assertJsonStructure(['errors' => ['ids']]);
});

it('refuses paths that are not product uploads, already used, or variants of another product', function () {
    $url = "/api/v1/admin/products/{$this->product['id']}/images";
    $path = piUpload();
    $this->postJson($url, ['path' => $path])->assertCreated();

    $this->postJson($url, ['path' => $path])->assertStatus(422)->assertJsonStructure(['errors' => ['path']]);
    $this->postJson($url, ['path' => 'product/2026/11/made-up.jpg'])->assertStatus(422);
    $brandLogo = $this->postJson('/api/v1/admin/uploads', ['file' => UploadedFile::fake()->image('b.png'), 'purpose' => 'brand'])->json('data.path');
    $this->postJson($url, ['path' => $brandLogo])->assertStatus(422);

    $other = $this->postJson('/api/v1/admin/products', [
        'slug' => 'other', 'name_en' => 'O', 'name_bn' => 'ও', 'category_id' => $this->product['category']['id'],
        'variants' => [['sku' => 'O-1', 'regular_price' => 100, 'selling_price' => 100]],
    ])->json('data');
    $this->postJson($url, ['path' => piUpload(), 'variant_id' => $other['variants'][0]['id']])
        ->assertStatus(422)->assertJsonStructure(['errors' => ['variant_id']]);

    // An image of another product is not reachable through this product's URL (scoped binding).
    $foreign = $this->postJson("/api/v1/admin/products/{$other['id']}/images", ['path' => piUpload()])->json('data.0.id');
    $this->deleteJson("{$url}/{$foreign}")->assertNotFound();
});

it('deletes the old file and thumbnail when an image is replaced or removed', function () {
    $url = "/api/v1/admin/products/{$this->product['id']}/images";
    $old = piUpload();
    $id = $this->postJson($url, ['path' => $old])->json('data.0.id');
    Storage::disk('media')->assertExists([$old, Media::thumbnailPath($old)]);

    $new = piUpload();
    $this->patchJson("{$url}/{$id}", ['path' => $new, 'alt_bn' => 'সামনে'])->assertOk()->assertJsonPath('data.0.path', $new);
    Storage::disk('media')->assertMissing([$old, Media::thumbnailPath($old)]);
    expect(Upload::where('path', $old)->exists())->toBeFalse();

    $this->deleteJson("{$url}/{$id}")->assertOk()->assertJsonPath('data', []);
    Storage::disk('media')->assertMissing([$new, Media::thumbnailPath($new)]);

    actingAsStaff('inventory-manager');
    $this->postJson($url, ['path' => 'x'])->assertForbidden();
});

it('scales stored images down to the configured long edge and writes a thumbnail', function () {
    config(['platform.media.max_edge' => 1000, 'platform.media.thumbnail_edge' => 200]);

    $response = $this->postJson('/api/v1/admin/uploads', ['file' => UploadedFile::fake()->image('wide.png', 3000, 1500), 'purpose' => 'product'])
        ->assertCreated()->assertJsonPath('data.width', 1000)->assertJsonPath('data.height', 500);

    $thumb = Storage::disk('media')->get(Media::thumbnailPath($response->json('data.path')));
    [$width, $height] = getimagesizefromstring($thumb);
    expect([$width, $height])->toBe([200, 100]);

    // Small images are never scaled up.
    $this->postJson('/api/v1/admin/uploads', ['file' => UploadedFile::fake()->image('s.jpg', 150, 100), 'purpose' => 'product'])
        ->assertJsonPath('data.width', 150);
});
