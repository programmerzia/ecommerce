<?php

namespace App\Modules\Media\Http\Resources;

use App\Platform\Media\Media;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class UploadResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->public_id,
            'path' => $this->path,
            'url' => Media::url($this->path),
            'width' => $this->width,
            'height' => $this->height,
            'size' => $this->size,
            'mime' => $this->mime,
        ];
    }
}
