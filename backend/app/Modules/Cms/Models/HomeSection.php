<?php

namespace App\Modules\Cms\Models;

use App\Modules\Cms\Enums\HomeSectionType;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;

class HomeSection extends Model
{
    protected $fillable = ['type', 'title_en', 'title_bn', 'config', 'sort_order', 'starts_at', 'ends_at', 'is_active'];

    protected function casts(): array
    {
        return [
            'type' => HomeSectionType::class,
            'config' => 'array',
            'sort_order' => 'integer',
            'starts_at' => 'datetime',
            'ends_at' => 'datetime',
            'is_active' => 'boolean',
        ];
    }

    public function scopeLive(Builder $query, $at = null): Builder
    {
        $at ??= now();

        return $query->where('is_active', true)
            ->where(fn ($q) => $q->whereNull('starts_at')->orWhere('starts_at', '<=', $at))
            ->where(fn ($q) => $q->whereNull('ends_at')->orWhere('ends_at', '>', $at));
    }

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
