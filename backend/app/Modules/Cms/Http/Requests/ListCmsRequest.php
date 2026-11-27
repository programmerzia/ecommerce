<?php

namespace App\Modules\Cms\Http\Requests;

use App\Modules\Cms\Enums\BannerPlacement;
use App\Modules\Cms\Enums\HomeSectionType;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/** Filters of the three admin lists (banners, home sections, pages); each ignores the ones that are not its own. */
class ListCmsRequest extends FormRequest
{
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
            'per_page' => ['sometimes', 'integer', 'min:1', 'max:100'],
        ];
    }
}
