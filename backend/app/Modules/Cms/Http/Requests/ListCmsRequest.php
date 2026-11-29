<?php

namespace App\Modules\Cms\Http\Requests;

use App\Modules\Cms\Enums\BannerPlacement;
use App\Modules\Cms\Enums\HomeSectionType;
use App\Platform\Http\Sorting;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/** Filters of the three admin lists (banners, home sections, pages); each ignores the ones that are not its own. */
class ListCmsRequest extends FormRequest
{
    public const BANNER_SORTS = ['sort_order', 'placement', 'title_en', 'starts_at', 'ends_at', 'created_at'];

    public const HOME_SECTION_SORTS = ['sort_order', 'type', 'created_at'];

    public const PAGE_SORTS = ['id', 'slug', 'title_en', 'updated_at', 'created_at'];

    /** The sort keys of the list this request is for. @return list<string> */
    public function allowedSorts(): array
    {
        return match (true) {
            str_contains($this->path(), 'home-sections') => self::HOME_SECTION_SORTS,
            str_contains($this->path(), 'pages') => self::PAGE_SORTS,
            default => self::BANNER_SORTS,
        };
    }

    public function authorize(): bool
    {
        return $this->user()->can('cms.manage');
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'q' => ['sometimes', 'string', 'max:100'],
            'placement' => ['sometimes', Rule::enum(BannerPlacement::class)],
            'type' => ['sometimes', Rule::enum(HomeSectionType::class)],
            'state' => ['sometimes', Rule::in(['live', 'scheduled', 'expired', 'inactive'])],
            'is_published' => ['sometimes', 'boolean'],
            'sort' => Sorting::rule($this->allowedSorts()),
            'per_page' => ['sometimes', 'integer', 'min:1', 'max:100'],
        ];
    }
}
