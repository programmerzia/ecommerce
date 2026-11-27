<?php

namespace App\Modules\Cms\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** What the storefront gets for a published page. */
class PublicPageResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        return [
            'slug' => $this->slug,
            'title_en' => $this->title_en,
            'title_bn' => $this->title_bn,
            'body_en' => $this->body_en,
            'body_bn' => $this->body_bn,
            'meta_title' => $this->meta_title,
            'meta_description' => $this->meta_description,
            'updated_at' => $this->updated_at?->toIso8601String(),
        ];
    }
}
