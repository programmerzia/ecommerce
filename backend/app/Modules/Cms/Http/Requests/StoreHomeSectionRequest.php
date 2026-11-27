<?php

namespace App\Modules\Cms\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Validator;

class StoreHomeSectionRequest extends FormRequest
{
    use HomeSectionFields;

    public function authorize(): bool
    {
        return $this->user()->can('cms.manage');
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return $this->fieldRules(creating: true);
    }

    public function after(): array
    {
        return [fn (Validator $v) => $this->checkSection($v, null)];
    }
}
