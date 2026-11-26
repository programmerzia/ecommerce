<?php

namespace App\Modules\Media\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/** Shared by the staff and the customer endpoint; the guard decides the purpose allow-list. */
class StoreUploadRequest extends FormRequest
{
    public function authorize(): bool
    {
        $user = $this->user();

        return $this->isStaff() ? $user->can('media.upload') : $user !== null;
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        $kb = (int) config('platform.media.max_kb');
        $mimes = implode(',', array_keys(config('platform.media.mimes')));

        return [
            'file' => [
                'required', 'file', 'max:'.$kb, 'mimetypes:'.$mimes,
                'dimensions:max_width='.config('platform.media.max_width').',max_height='.config('platform.media.max_height'),
            ],
            'purpose' => ['required', 'string', Rule::in($this->allowedPurposes())],
        ];
    }

    /** @return list<string> */
    public function allowedPurposes(): array
    {
        return config('platform.media.purposes.'.($this->isStaff() ? 'staff' : 'customer'));
    }

    private function isStaff(): bool
    {
        return $this->is('api/v1/admin/*');
    }
}
