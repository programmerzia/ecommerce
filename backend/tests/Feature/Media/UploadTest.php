<?php

use App\Platform\Media\Media;
use App\Platform\Media\Upload;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;

beforeEach(fn () => Storage::fake('media'));

it('stores a re-encoded image for staff and returns its url', function () {
    actingAsStaff('product-manager');

    $response = $this->postJson('/api/v1/admin/uploads', [
        'file' => UploadedFile::fake()->image('a.jpg', 120, 80),
        'purpose' => 'product',
    ])->assertCreated()->assertJsonPath('data.width', 120)->assertJsonPath('data.mime', 'image/jpeg');

    $path = $response->json('data.path');
    expect($path)->toMatch('#^product/\d{4}/\d{2}/[0-9a-z]{26}\.jpg$#');
    Storage::disk('media')->assertExists($path);
    expect(Media::url($path))->toBe($response->json('data.url'));
    expect(Upload::where('path', $path)->first()->attached_at)->toBeNull();
});

it('rejects svg, wrong purposes and staff without permission', function () {
    actingAsStaff('product-manager');
    $svg = UploadedFile::fake()->createWithContent('x.svg', '<svg xmlns="http://www.w3.org/2000/svg"/>');
    $this->postJson('/api/v1/admin/uploads', ['file' => $svg, 'purpose' => 'product'])->assertStatus(422);
    $this->postJson('/api/v1/admin/uploads', ['file' => UploadedFile::fake()->image('a.png'), 'purpose' => 'nope'])->assertStatus(422);

    actingAsStaff('order-manager');
    $this->postJson('/api/v1/admin/uploads', ['file' => UploadedFile::fake()->image('a.png'), 'purpose' => 'product'])->assertForbidden();
});

it('lets customers upload review images only and prunes unattached files', function () {
    actingAsCustomer();
    $this->postJson('/api/v1/uploads', ['file' => UploadedFile::fake()->image('a.png'), 'purpose' => 'product'])->assertStatus(422);
    $path = $this->postJson('/api/v1/uploads', ['file' => UploadedFile::fake()->image('a.png'), 'purpose' => 'review'])
        ->assertCreated()->json('data.path');

    $this->travel(25)->hours();
    expect(Media::pruneUnattached())->toBe(1);
    Storage::disk('media')->assertMissing($path);
    expect(Upload::count())->toBe(0);
});
