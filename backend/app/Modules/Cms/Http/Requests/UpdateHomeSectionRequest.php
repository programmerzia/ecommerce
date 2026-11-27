<?php

namespace App\Modules\Cms\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Validator;

class UpdateHomeSectionRequest extends FormRequest
{
    use HomeSectionFields;

    public function authorize(): bool
    {
        return $this->user()->can('cms.manage');
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return $this->fieldRules(creating: false);
    }

    public function after(): array
    {
        return [fn (Validator $v) => $this->checkSection($v, $this->route('home_section'))];
    }
}
