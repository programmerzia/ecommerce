<?php

namespace App\Modules\Catalog\Http\Requests;

use App\Platform\Media\Media;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/** `path` is the path returned by POST /admin/uploads with purpose=product; each file backs one image only. */
class StoreProductImageRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()->can('catalog.manage');
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'path' => ['required', ...self::pathRules()],
            'variant_id' => self::variantRules($this->route('product')->id),
            'alt_en' => ['nullable', 'string', 'max:255'],
            'alt_bn' => ['nullable', 'string', 'max:255'],
        ];
    }

    /** @return list<mixed> */
    public static function pathRules(?int $ignoreImageId = null): array
    {
        return [
            'string', 'max:255',
            Rule::exists('uploads', 'path')->where('disk', Media::disk())->where('purpose', 'product'),
            Rule::unique('product_images', 'path')->ignore($ignoreImageId),
        ];
    }

    /** @return list<mixed> */
    public static function variantRules(int $productId): array
    {
        return [
            'nullable', 'integer',
            Rule::exists('product_variants', 'id')->where('product_id', $productId)->whereNull('deleted_at'),
        ];
    }
}
