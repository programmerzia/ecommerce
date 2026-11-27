<?php

namespace App\Modules\Cms\Models;

use App\Modules\Cms\Enums\BannerPlacement;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;

class Banner extends Model
{
    protected $fillable = [
        'placement', 'title_en', 'title_bn', 'subtitle_en', 'subtitle_bn', 'cta_label_en', 'cta_label_bn',
        'image_desktop_path', 'image_mobile_path', 'link_url', 'sort_order', 'starts_at', 'ends_at', 'is_active',
    ];

    protected function casts(): array
    {
        return [
            'placement' => BannerPlacement::class,
            'sort_order' => 'integer',
            'starts_at' => 'datetime',
            'ends_at' => 'datetime',
            'is_active' => 'boolean',
        ];
    }

    /** Active and inside its schedule at `$at` (open ended on either side when the date is null). */
    public function scopeLive(Builder $query, $at = null): Builder
    {
        $at ??= now();

        return $query->where('is_active', true)
            ->where(fn ($q) => $q->whereNull('starts_at')->orWhere('starts_at', '<=', $at))
            ->where(fn ($q) => $q->whereNull('ends_at')->orWhere('ends_at', '>', $at));
    }

    /** `live`, `scheduled` (starts later), `expired`, or `inactive`. */
    public function state(): string
    {
        return match (true) {
            ! $this->is_active => 'inactive',
            $this->starts_at !== null && $this->starts_at->isFuture() => 'scheduled',
            $this->ends_at !== null && $this->ends_at->lte(now()) => 'expired',
            default => 'live',
        };
    }
}
