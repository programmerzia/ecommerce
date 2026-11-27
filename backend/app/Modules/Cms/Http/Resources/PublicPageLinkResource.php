<?php

namespace App\Modules\Cms\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** A published page in the footer list: no body. */
class PublicPageLinkResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        return ['slug' => $this->slug, 'title_en' => $this->title_en, 'title_bn' => $this->title_bn];
    }
}
