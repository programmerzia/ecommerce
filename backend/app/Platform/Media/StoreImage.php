<?php

namespace App\Platform\Media;

use App\Platform\Http\ApiException;
use GdImage;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

/**
 * Re-encodes an uploaded image with GD (which drops EXIF/GPS and any
 * embedded payload), scales it down to `max_edge` on its long side, and stores
 * it under {purpose}/{yyyy}/{mm}/{ulid}.{ext} with a `thumbnail_edge` copy at
 * {ulid}_thumb.{ext} (see Media::thumbnailPath). Resizing happens once, here.
 */
final class StoreImage
{
    public function handle(UploadedFile $file, string $purpose, ?Model $uploader = null): Upload
    {
        $info = @getimagesize($file->getRealPath());
        $allowed = config('platform.media.mimes');

        if ($info === false || ! isset($allowed[$info['mime']])) {
            throw $this->invalid(__('The file is not a valid JPEG, PNG or WebP image.'));
        }

        [$width, $height] = $info;
        if ($width > config('platform.media.max_width') || $height > config('platform.media.max_height')) {
            throw $this->invalid(__('The image dimensions are too large.'));
        }

        $mime = $info['mime'];
        $source = @imagecreatefromstring((string) file_get_contents($file->getRealPath()));
        if (! $source instanceof GdImage) {
            throw $this->invalid(__('The image could not be read.'));
        }

        if (! imageistruecolor($source)) {
            imagepalettetotruecolor($source);
        }
        $source = $this->orient($source, $mime, $file->getRealPath());
        $source = $this->fit($source, (int) config('platform.media.max_edge', 2000));
        $width = imagesx($source);
        $height = imagesy($source);

        $binary = $this->encode($source, $mime);
        $thumbnail = $this->encode($this->fit($source, (int) config('platform.media.thumbnail_edge', 400)), $mime);
        $ext = $allowed[$mime];
        $path = sprintf('%s/%s/%s.%s', $purpose, now()->format('Y/m'), Str::lower((string) Str::ulid()), $ext);
        $disk = Media::disk();

        Storage::disk($disk)->put($path, $binary, 'public');
        Storage::disk($disk)->put(Media::thumbnailPath($path), $thumbnail, 'public');

        return Upload::create([
            'disk' => $disk,
            'path' => $path,
            'mime' => $mime,
            'size' => strlen($binary),
            'width' => $width,
            'height' => $height,
            'purpose' => $purpose,
            'uploader_type' => $uploader?->getMorphClass(),
            'uploader_id' => $uploader?->getKey(),
        ]);
    }

    /** Apply the EXIF orientation before the metadata is dropped, so photos stay upright. */
    private function orient(GdImage $image, string $mime, string $file): GdImage
    {
        if ($mime !== 'image/jpeg' || ! function_exists('exif_read_data')) {
            return $image;
        }

        $orientation = @exif_read_data($file)['Orientation'] ?? 1;
        $rotated = match ($orientation) {
            3 => imagerotate($image, 180, 0),
            6 => imagerotate($image, -90, 0),
            8 => imagerotate($image, 90, 0),
            default => $image,
        };

        return $rotated instanceof GdImage ? $rotated : $image;
    }

    /** Scale down (never up) so the long edge is at most $edge pixels, keeping the aspect ratio and transparency. */
    private function fit(GdImage $image, int $edge): GdImage
    {
        $width = imagesx($image);
        $height = imagesy($image);
        if ($edge <= 0 || max($width, $height) <= $edge) {
            return $image;
        }

        $newWidth = $width >= $height ? $edge : max(1, intdiv($width * $edge, $height));
        $newHeight = $width >= $height ? max(1, intdiv($height * $edge, $width)) : $edge;

        $resized = imagecreatetruecolor($newWidth, $newHeight);
        imagealphablending($resized, false);
        imagesavealpha($resized, true);
        imagefill($resized, 0, 0, (int) imagecolorallocatealpha($resized, 0, 0, 0, 127));
        imagecopyresampled($resized, $image, 0, 0, 0, 0, $newWidth, $newHeight, $width, $height);

        return $resized;
    }

    private function encode(GdImage $image, string $mime): string
    {
        if ($mime !== 'image/jpeg') {
            imagealphablending($image, false);
            imagesavealpha($image, true);
        }

        ob_start();
        $ok = match ($mime) {
            'image/png' => imagepng($image, null, 6),
            'image/webp' => imagewebp($image, null, 85),
            default => imagejpeg($image, null, (int) config('platform.media.jpeg_quality', 85)),
        };
        $binary = (string) ob_get_clean();

        if (! $ok || $binary === '') {
            throw $this->invalid(__('The image could not be processed.'));
        }

        return $binary;
    }

    private function invalid(string $message): ApiException
    {
        return new ApiException('VALIDATION_FAILED', $message, 422, ['file' => [$message]]);
    }
}
