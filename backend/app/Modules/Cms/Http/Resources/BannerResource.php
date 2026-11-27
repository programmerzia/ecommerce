<?php

namespace App\Modules\Cms\Http\Resources;

use App\Platform\Media\Media;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** Admin shape of a banner: every field plus the schedule `state`. The public shape is Queries\HomeFeed::bannerCard. */
class BannerResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'placement' => $this->placement->value,
            'title_en' => $this->title_en,
            'title_bn' => $this->title_bn,
            'subtitle_en' => $this->subtitle_en,
            'subtitle_bn' => $this->subtitle_bn,
            'cta_label_en' => $this->cta_label_en,
            'cta_label_bn' => $this->cta_label_bn,
            'image_desktop_path' => $this->image_desktop_path,
            'image_desktop_url' => Media::url($this->image_desktop_path),
            'image_mobile_path' => $this->image_mobile_path,
            'image_mobile_url' => Media::url($this->image_mobile_path),
            'link_url' => $this->link_url,
            'sort_order' => $this->sort_order,
            'starts_at' => $this->starts_at?->toIso8601String(),
            'ends_at' => $this->ends_at?->toIso8601String(),
            'is_active' => $this->is_active,
            'state' => $this->state(),
            'created_at' => $this->created_at?->toIso8601String(),
            'updated_at' => $this->updated_at?->toIso8601String(),
        ];
    }
}
