<?php

namespace App\Modules\Catalog\Http\Resources;

use App\Platform\Media\Media;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** The JSON shape of one Category row (no children). The public tree is built by CategoryCatalog. */
class CategoryResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'parent_id' => $this->parent_id,
            'slug' => $this->slug,
            'name_en' => $this->name_en,
            'name_bn' => $this->name_bn,
            'image_url' => Media::url($this->image_path),
            'banner_url' => Media::url($this->banner_path),
            'sort_order' => $this->sort_order,
            'is_active' => $this->is_active,
            'meta_title' => $this->meta_title,
            'meta_description' => $this->meta_description,
            'depth' => $this->depth,
            'path' => $this->path,
        ];
    }
}
