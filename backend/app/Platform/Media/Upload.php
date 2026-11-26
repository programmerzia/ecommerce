<?php

namespace App\Platform\Media;

use App\Platform\Support\HasPublicId;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\MorphTo;

/**
 * One stored file. Written by StoreImage, read through the Media helper.
 * `attached_at` stays null until a module claims the file (Media::attach);
 * unattached rows older than the prune window are deleted by the scheduler.
 */
class Upload extends Model
{
    use HasPublicId;

    protected $guarded = [];

    protected function casts(): array
    {
        return [
            'size' => 'integer',
            'width' => 'integer',
            'height' => 'integer',
            'attached_at' => 'datetime',
        ];
    }

    public function uploader(): MorphTo
    {
        return $this->morphTo();
    }
}
