<?php

namespace App\Platform\Media;

use DateTimeInterface;
use Illuminate\Support\Facades\Storage;

/**
 * The file helper every module uses. Modules store a relative `path` (never a URL)
 * and call these methods:
 *
 *   Media::url($product->image_path)          full public URL (CDN-ready)
 *   Media::thumbnailUrl($path)                the small copy StoreImage writes next to every image
 *   Media::attach($path)                      claim an upload so it is not pruned
 *   Media::delete($path)                      remove the file and its row
 *   Media::temporaryUrl($path)                time-limited URL for the private disk
 */
final class Media
{
    public static function disk(): string
    {
        return config('platform.media.disk');
    }

    public static function privateDisk(): string
    {
        return config('platform.media.private_disk');
    }

    /** Full public URL for a stored path, or null for an empty path. */
    public static function url(?string $path): ?string
    {
        return $path === null || $path === '' ? null : Storage::disk(self::disk())->url($path);
    }

    /** Where StoreImage puts the thumbnail of an image: `a/b/{ulid}.jpg` -> `a/b/{ulid}_thumb.jpg`. */
    public static function thumbnailPath(string $path): string
    {
        return (string) preg_replace('/(\.[A-Za-z0-9]+)$/', '_thumb$1', $path, 1);
    }

    /** Public URL of the thumbnail, or null for an empty path. */
    public static function thumbnailUrl(?string $path): ?string
    {
        return $path === null || $path === '' ? null : self::url(self::thumbnailPath($path));
    }

    /**
     * Time-limited URL for a file on the private disk. On the local driver this is
     * Laravel's signed local route (disk has `serve` => true); on S3 it is a presigned URL.
     */
    public static function temporaryUrl(string $path, ?DateTimeInterface $expiresAt = null): string
    {
        return Storage::disk(self::privateDisk())->temporaryUrl(
            $path,
            $expiresAt ?? now()->addMinutes((int) config('platform.media.temporary_url_minutes', 15)),
        );
    }

    /**
     * Mark uploads as used so the prune job keeps them.
     *
     * @param  string|list<string>  $paths
     */
    public static function attach(string|array $paths): int
    {
        return Upload::query()
            ->where('disk', self::disk())
            ->whereIn('path', (array) $paths)
            ->whereNull('attached_at')
            ->update(['attached_at' => now()]);
    }

    /**
     * Copy a stored image and its thumbnail (when it has one) to another path on the media disk. The copy
     * has no `uploads` row: it belongs to whoever asked for it (e.g. an order snapshot) and is never pruned.
     * Returns false, copying nothing, when the source file no longer exists. An existing target is kept
     * (so a retried copy is harmless).
     */
    public static function copy(string $from, string $to): bool
    {
        $disk = Storage::disk(self::disk());

        if (! $disk->exists($from)) {
            return false;
        }

        if (! $disk->exists($to)) {
            $disk->copy($from, $to);
        }

        $fromThumb = self::thumbnailPath($from);
        $toThumb = self::thumbnailPath($to);
        if ($disk->exists($fromThumb) && ! $disk->exists($toThumb)) {
            $disk->copy($fromThumb, $toThumb);
        }

        return true;
    }

    /** Delete the file and its thumbnail (from the media disk, or the private disk when $private) and its upload row. */
    public static function delete(?string $path, bool $private = false): void
    {
        if ($path === null || $path === '') {
            return;
        }

        $disk = $private ? self::privateDisk() : self::disk();

        Storage::disk($disk)->delete([$path, self::thumbnailPath($path)]);
        Upload::query()->where('disk', $disk)->where('path', $path)->delete();
    }

    /** Delete uploads never attached within the window. Returns how many were removed. */
    public static function pruneUnattached(?int $hours = null): int
    {
        $cutoff = now()->subHours($hours ?? (int) config('platform.media.prune_after_hours', 24));
        $count = 0;

        Upload::query()
            ->whereNull('attached_at')
            ->where('created_at', '<', $cutoff)
            ->orderBy('id')
            ->chunkById(200, function ($uploads) use (&$count) {
                foreach ($uploads as $upload) {
                    Storage::disk($upload->disk)->delete([$upload->path, self::thumbnailPath($upload->path)]);
                    $upload->delete();
                    $count++;
                }
            });

        return $count;
    }
}
