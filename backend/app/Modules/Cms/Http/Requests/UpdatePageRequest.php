<?php

namespace App\Modules\Cms\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

/** The slug is not editable: footer and sitemap links point at it. Create a new page instead. */
class UpdatePageRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()->can('cms.manage');
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'title_en' => ['sometimes', 'string', 'max:200'],
            'title_bn' => ['sometimes', 'string', 'max:200'],
            'body_en' => ['sometimes', 'string', 'max:200000'],
            'body_bn' => ['sometimes', 'string', 'max:200000'],
            'meta_title' => ['nullable', 'string', 'max:255'],
            'meta_description' => ['nullable', 'string', 'max:500'],
            'is_published' => ['sometimes', 'boolean'],
        ];
    }
}
