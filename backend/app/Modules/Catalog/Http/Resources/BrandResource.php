<?php

namespace App\Modules\Catalog\Http\Resources;

use App\Platform\Media\Media;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * The JSON shape of a Brand. This is the ONLY place it is defined:
 * never return a model or a hand-built array from a controller.
 */
class BrandResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'slug' => $this->slug,
            'name_en' => $this->name_en,
            'name_bn' => $this->name_bn,
            'logo_url' => Media::url($this->logo_path),
            'is_active' => $this->is_active,
            // Money fields are returned as the Money object: 'price' => $this->price,
        ];
    }
}
