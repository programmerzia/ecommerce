<?php

namespace App\Modules\Engagement\Support;

use App\Platform\Media\Media;
use App\Platform\Media\Upload;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Validation\ValidationException;

/** Support attachments are images the author uploaded themselves with purpose `support`; saving a message claims them. */
final class TicketAttachments
{
    public const MAX = 3;

    /**
     * @param  list<string>  $uploadIds  public ids
     * @return list<string> the stored paths, in the order given
     */
    public static function claim(Model $author, array $uploadIds): array
    {
        $uploadIds = array_values(array_unique($uploadIds));
        if ($uploadIds === []) {
            return [];
        }

        $uploads = Upload::query()->whereIn('public_id', $uploadIds)->where('purpose', 'support')->whereNull('attached_at')
            ->where('uploader_type', $author->getMorphClass())->where('uploader_id', $author->getKey())->get()->keyBy('public_id');

        if ($uploads->count() !== count($uploadIds)) {
            throw ValidationException::withMessages(['attachments' => [__('One of the attachments is not valid. Upload it again.')]]);
        }

        $paths = array_map(fn ($id) => $uploads[$id]->path, $uploadIds);
        Media::attach($paths);

        return $paths;
    }

    /** @return list<array{url: ?string, thumbnail_url: ?string}> */
    public static function present(?array $paths): array
    {
        return array_map(fn ($p) => ['url' => Media::url($p), 'thumbnail_url' => Media::thumbnailUrl($p)], $paths ?? []);
    }
}
