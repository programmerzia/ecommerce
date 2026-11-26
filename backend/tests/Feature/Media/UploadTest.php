<?php

use App\Platform\Media\Media;
use App\Platform\Media\Upload;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;

beforeEach(function () {
    Storage::fake('media');
    Storage::fake('documents');
});

/** Builds a JPEG with an EXIF APP1 segment (orientation 1, GPS latitude ref N) inserted after SOI. */
function jpegWithExifGps(int $width = 64, int $height = 48): string
{
    $image = imagecreatetruecolor($width, $height);
    ob_start();
    imagejpeg($image);
    $jpeg = (string) ob_get_clean();

    // TIFF (little endian): IFD0 at offset 8 with Orientation and GPSInfo pointer; GPS IFD at 38.
    $tiff = 'II*'."\0".pack('V', 8)
        .pack('v', 2)
        .pack('v', 0x0112).pack('v', 3).pack('V', 1).pack('v', 1).pack('v', 0)
        .pack('v', 0x8825).pack('v', 4).pack('V', 1).pack('V', 38)
        .pack('V', 0)
        .pack('v', 1)
        .pack('v', 0x0001).pack('v', 2).pack('V', 2)."N\0\0\0"
        .pack('V', 0);

    $payload = "Exif\0\0".$tiff;
    $app1 = "\xFF\xE1".pack('n', strlen($payload) + 2).$payload;

    return substr($jpeg, 0, 2).$app1.substr($jpeg, 2);
}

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

describe('admin upload', function () {
    it('returns 401 when unauthenticated', function () {
        $this->postJson('/api/v1/admin/uploads', [
            'file' => UploadedFile::fake()->image('a.jpg'),
            'purpose' => 'product',
        ])->assertUnauthorized();

        expect(Upload::count())->toBe(0);
    });

    it('returns 403 for staff without media.upload', function () {
        actingAsStaff('order-manager');

        $this->postJson('/api/v1/admin/uploads', [
            'file' => UploadedFile::fake()->image('a.jpg'),
            'purpose' => 'product',
        ])->assertForbidden();

        expect(Upload::count())->toBe(0);
    });

    it('returns the upload shape, stores the file and records uploader, purpose and dimensions', function () {
        $staff = actingAsStaff('product-manager');

        $response = $this->postJson('/api/v1/admin/uploads', [
            'file' => UploadedFile::fake()->image('shirt.jpg', 120, 80),
            'purpose' => 'product',
        ])->assertCreated();

        $response->assertJsonStructure(['data' => ['id', 'path', 'url', 'width', 'height', 'size', 'mime']]);
        $data = $response->json('data');
        expect($data['width'])->toBe(120)
            ->and($data['height'])->toBe(80)
            ->and($data['mime'])->toBe('image/jpeg')
            ->and($data['size'])->toBeInt()->toBeGreaterThan(0)
            ->and($data['url'])->toBe(Media::url($data['path']));

        Storage::disk('media')->assertExists($data['path']);
        expect(Storage::disk('media')->size($data['path']))->toBe($data['size']);

        $upload = Upload::where('public_id', $data['id'])->firstOrFail();
        expect($upload->path)->toBe($data['path'])
            ->and($upload->purpose)->toBe('product')
            ->and($upload->width)->toBe(120)
            ->and($upload->height)->toBe(80)
            ->and($upload->uploader->is($staff))->toBeTrue();
    });

    it('stores the file under {purpose}/{yyyy}/{mm}/{ulid}.{ext}', function () {
        actingAsStaff('product-manager');

        $path = $this->postJson('/api/v1/admin/uploads', [
            'file' => UploadedFile::fake()->image('a.png'),
            'purpose' => 'banner',
        ])->assertCreated()->json('data.path');

        expect($path)->toMatch('#^banner/\d{4}/\d{2}/[0-9a-z]{26}\.png$#');
        expect($path)->toStartWith('banner/'.now()->format('Y/m').'/');
    });

    it('keeps png and webp uploads in their own format', function () {
        actingAsStaff('product-manager');

        $png = $this->postJson('/api/v1/admin/uploads', [
            'file' => UploadedFile::fake()->image('a.png', 40, 30),
            'purpose' => 'product',
        ])->assertCreated();
        expect($png->json('data.mime'))->toBe('image/png')
            ->and($png->json('data.path'))->toEndWith('.png');
        Storage::disk('media')->assertExists($png->json('data.path'));

        $webp = $this->postJson('/api/v1/admin/uploads', [
            'file' => UploadedFile::fake()->image('a.webp', 40, 30),
            'purpose' => 'product',
        ])->assertCreated();
        expect($webp->json('data.mime'))->toBe('image/webp')
            ->and($webp->json('data.path'))->toEndWith('.webp');
        Storage::disk('media')->assertExists($webp->json('data.path'));
    });
});

describe('customer upload', function () {
    it('returns 401 when unauthenticated', function () {
        $this->postJson('/api/v1/uploads', [
            'file' => UploadedFile::fake()->image('a.jpg'),
            'purpose' => 'review',
        ])->assertUnauthorized();
    });

    it('accepts review and return purposes', function () {
        $customer = actingAsCustomer();

        foreach (['review', 'return'] as $purpose) {
            $response = $this->postJson('/api/v1/uploads', [
                'file' => UploadedFile::fake()->image("{$purpose}.jpg", 50, 50),
                'purpose' => $purpose,
            ])->assertCreated();

            expect($response->json('data.path'))->toStartWith($purpose.'/');
            Storage::disk('media')->assertExists($response->json('data.path'));
            expect(Upload::where('path', $response->json('data.path'))->firstOrFail()->uploader->is($customer))->toBeTrue();
        }
    });

    it('rejects staff-only purposes with 422', function () {
        actingAsCustomer();

        foreach (['product', 'brand', 'category', 'banner'] as $purpose) {
            $this->postJson('/api/v1/uploads', [
                'file' => UploadedFile::fake()->image('a.jpg'),
                'purpose' => $purpose,
            ])->assertStatus(422)->assertJsonValidationErrors('purpose');
        }

        expect(Upload::count())->toBe(0);
    });

    it('refuses a staff token on the customer endpoint', function () {
        actingAsStaff('product-manager');

        $this->postJson('/api/v1/uploads', [
            'file' => UploadedFile::fake()->image('a.jpg'),
            'purpose' => 'review',
        ])->assertUnauthorized();

        expect(Upload::count())->toBe(0);
    });

    it('refuses a customer token on the staff endpoint', function () {
        actingAsCustomer();

        $this->postJson('/api/v1/admin/uploads', [
            'file' => UploadedFile::fake()->image('a.jpg'),
            'purpose' => 'review',
        ])->assertUnauthorized();

        expect(Upload::count())->toBe(0);
    });
});

describe('upload validation', function () {
    it('rejects an unknown purpose with 422', function () {
        actingAsStaff('product-manager');

        $this->postJson('/api/v1/admin/uploads', [
            'file' => UploadedFile::fake()->image('a.jpg'),
            'purpose' => 'unknown',
        ])->assertStatus(422)->assertJsonValidationErrors('purpose');
    });

    it('rejects svg content even when named .svg', function () {
        actingAsStaff('product-manager');

        $this->postJson('/api/v1/admin/uploads', [
            'file' => UploadedFile::fake()->createWithContent('x.svg', '<svg xmlns="http://www.w3.org/2000/svg"/>'),
            'purpose' => 'product',
        ])->assertStatus(422)->assertJsonValidationErrors('file');
    });

    it('rejects a text file renamed to .jpg (content sniffing)', function () {
        actingAsStaff('product-manager');

        $this->postJson('/api/v1/admin/uploads', [
            'file' => UploadedFile::fake()->createWithContent('fake.jpg', str_repeat("just some text\n", 20)),
            'purpose' => 'product',
        ])->assertStatus(422)->assertJsonValidationErrors('file');

        expect(Upload::count())->toBe(0);
    });

    it('rejects gif images', function () {
        actingAsStaff('product-manager');

        $this->postJson('/api/v1/admin/uploads', [
            'file' => UploadedFile::fake()->image('a.gif', 20, 20),
            'purpose' => 'product',
        ])->assertStatus(422)->assertJsonValidationErrors('file');
    });

    it('rejects a file over the configured maximum size', function () {
        config(['platform.media.max_kb' => 1]);
        actingAsStaff('product-manager');

        $this->postJson('/api/v1/admin/uploads', [
            'file' => UploadedFile::fake()->image('big.jpg', 400, 400)->size(10),
            'purpose' => 'product',
        ])->assertStatus(422)->assertJsonValidationErrors('file');
    });

    it('rejects an image over the maximum dimensions', function () {
        config(['platform.media.max_width' => 100, 'platform.media.max_height' => 100]);
        actingAsStaff('product-manager');

        $this->postJson('/api/v1/admin/uploads', [
            'file' => UploadedFile::fake()->image('wide.jpg', 200, 50),
            'purpose' => 'product',
        ])->assertStatus(422)->assertJsonValidationErrors('file');
    });
});

describe('metadata stripping', function () {
    it('removes EXIF (including GPS) from the stored jpeg', function () {
        if (! function_exists('exif_read_data')) {
            $this->markTestSkipped('The exif extension is not available.');
        }

        $bytes = jpegWithExifGps();
        $source = UploadedFile::fake()->createWithContent('photo.jpg', $bytes);

        $before = @exif_read_data($source->getRealPath(), 'ANY_TAG', true);
        if (! is_array($before) || ! isset($before['GPS'])) {
            $this->markTestSkipped('This PHP build does not read the crafted EXIF GPS block.');
        }

        actingAsStaff('product-manager');
        $path = $this->postJson('/api/v1/admin/uploads', [
            'file' => $source,
            'purpose' => 'product',
        ])->assertCreated()->json('data.path');

        $stored = Storage::disk('media')->path($path);
        $after = @exif_read_data($stored, 'ANY_TAG', true);
        expect(is_array($after) ? $after : [])->not->toHaveKeys(['GPS', 'IFD0'])
            ->and(file_get_contents($stored))->not->toContain("Exif\0\0")
            ->and(file_get_contents($stored))->not->toContain('GPS');
    });
});

describe('Media helper', function () {
    it('returns a full url for a path and null for null or empty', function () {
        // The fake disk drops the host from its URL, so give it the production-style base explicitly.
        Storage::fake('media', ['url' => 'https://cdn.example.test/media']);

        expect(Media::url('product/2026/11/x.jpg'))
            ->toBe('https://cdn.example.test/media/product/2026/11/x.jpg');
        expect(Media::url('product/2026/11/x.jpg'))
            ->toStartWith('http')
            ->toEndWith('/product/2026/11/x.jpg');
        expect(Media::url(null))->toBeNull();
        expect(Media::url(''))->toBeNull();
    });

    it('attach sets attached_at on unattached uploads', function () {
        actingAsStaff('product-manager');
        $path = $this->postJson('/api/v1/admin/uploads', [
            'file' => UploadedFile::fake()->image('a.jpg'),
            'purpose' => 'product',
        ])->assertCreated()->json('data.path');

        expect(Media::attach($path))->toBe(1);

        $upload = Upload::where('path', $path)->firstOrFail();
        expect($upload->attached_at)->not->toBeNull();
        expect(Media::attach($path))->toBe(0);
    });

    it('delete removes the file and its row, on the media disk', function () {
        actingAsStaff('product-manager');
        $path = $this->postJson('/api/v1/admin/uploads', [
            'file' => UploadedFile::fake()->image('a.jpg'),
            'purpose' => 'product',
        ])->assertCreated()->json('data.path');

        Media::delete($path);

        Storage::disk('media')->assertMissing($path);
        expect(Upload::where('path', $path)->exists())->toBeFalse();
    });

    it('delete removes a file on the private documents disk when asked', function () {
        Storage::disk('documents')->put('vendor/kyc/doc.pdf', 'pdf-bytes');

        Media::delete('vendor/kyc/doc.pdf', private: true);

        Storage::disk('documents')->assertMissing('vendor/kyc/doc.pdf');
    });

    it('pruneUnattached removes old unattached uploads and keeps recent and attached ones', function () {
        actingAsStaff('product-manager');
        $upload = fn () => $this->postJson('/api/v1/admin/uploads', [
            'file' => UploadedFile::fake()->image('a.jpg'),
            'purpose' => 'product',
        ])->assertCreated()->json('data.path');

        $oldUnattached = $upload();
        $oldAttached = $upload();
        Media::attach($oldAttached);

        $this->travel(25)->hours();
        $recentUnattached = $upload();

        expect(Media::pruneUnattached())->toBe(1);

        Storage::disk('media')->assertMissing($oldUnattached);
        Storage::disk('media')->assertExists($oldAttached);
        Storage::disk('media')->assertExists($recentUnattached);
        expect(Upload::where('path', $oldUnattached)->exists())->toBeFalse()
            ->and(Upload::where('path', $oldAttached)->exists())->toBeTrue()
            ->and(Upload::where('path', $recentUnattached)->exists())->toBeTrue();
    });

    it('pruneUnattached honours an explicit hour window', function () {
        actingAsStaff('product-manager');
        $path = $this->postJson('/api/v1/admin/uploads', [
            'file' => UploadedFile::fake()->image('a.jpg'),
            'purpose' => 'product',
        ])->assertCreated()->json('data.path');

        $this->travel(2)->hours();

        expect(Media::pruneUnattached(hours: 3))->toBe(0);
        Storage::disk('media')->assertExists($path);

        $this->travel(2)->hours();

        expect(Media::pruneUnattached(hours: 3))->toBe(1);
        Storage::disk('media')->assertMissing($path);
    });
});
