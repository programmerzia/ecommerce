<?php

namespace App\Modules\Catalog\Http\Resources;

use App\Platform\Media\Media;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Support\Collection;

/** One gallery image with full URLs. Safe for the storefront: nothing internal. */
class ProductImageResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'variant_id' => $this->variant_id,
            'path' => $this->path,
            'url' => Media::url($this->path),
            'thumbnail_url' => Media::thumbnailUrl($this->path),
            'alt_en' => $this->alt_en,
            'alt_bn' => $this->alt_bn,
            'sort_order' => $this->sort_order,
        ];
    }

    /**
     * A product's images in display order. The first one is the primary image, so there is
     * always exactly one primary while the product has images.
     *
     * @return list<array<string, mixed>>
     */
    public static function gallery(Collection $images): array
    {
        return $images->sortBy([['sort_order', 'asc'], ['id', 'asc']])->values()
            ->map(fn ($image, int $i) => self::make($image)->resolve(request()) + ['is_primary' => $i === 0])
            ->all();
    }
}
