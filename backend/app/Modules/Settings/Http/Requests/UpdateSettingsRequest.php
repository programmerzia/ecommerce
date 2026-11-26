<?php

namespace App\Modules\Settings\Http\Requests;

use App\Platform\Settings\SettingDefinition;
use App\Platform\Settings\SettingDefinitions;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Validator;

class UpdateSettingsRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()->can('settings.update');
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        $rules = ['settings' => ['required', 'array', 'min:1']];

        foreach (SettingDefinitions::all() as $key => $definition) {
            // Keys contain dots, so the nested rule path is built per key.
            $rules['settings.'.$key] = ['sometimes', ...$this->typeRules($definition), ...$definition->rules];
        }

        return $rules;
    }

    /** @return list<callable(Validator): void> */
    public function after(): array
    {
        return [function (Validator $validator) {
            $unknown = array_diff(array_keys((array) $this->input('settings')), array_keys(SettingDefinitions::all()));

            foreach ($unknown as $key) {
                $validator->errors()->add('settings.'.$key, __('Unknown setting.'));
            }
        }];
    }

    /** @return list<string> */
    private function typeRules(SettingDefinition $definition): array
    {
        return match ($definition->type) {
            'int' => ['integer:strict'],
            'money' => ['integer:strict', 'min:0'], // integer poisha, never a float
            'bool' => ['boolean'],
            'string' => in_array('required', $definition->rules, true) ? ['string'] : ['nullable', 'string'],
            default => [],
        };
    }
}
