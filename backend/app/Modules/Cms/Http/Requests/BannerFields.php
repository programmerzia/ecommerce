<?php

namespace App\Modules\Cms\Http\Requests;

use App\Modules\Cms\Enums\BannerPlacement;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

/** The rules shared by StoreBannerRequest and UpdateBannerRequest. */
trait BannerFields
{
    /** A site path ("/products") or an https URL: never `javascript:`, `//host` or plain http. */
    public const LINK_PATTERN = '#^(/(?!/)\S*|https://\S+)$#';

    /** @return array<string, mixed> */
    protected function fieldRules(bool $creating): array
    {
        $req = $creating ? 'required' : 'sometimes';
        $image = fn () => Rule::exists('uploads', 'path')->where('purpose', 'banner');

        return [
            'placement' => [$req, Rule::enum(BannerPlacement::class)],
            'title_en' => [$req, 'string', 'max:200'],
            'title_bn' => [$req, 'string', 'max:200'],
            'subtitle_en' => ['nullable', 'string', 'max:300'],
            'subtitle_bn' => ['nullable', 'string', 'max:300'],
            'cta_label_en' => ['nullable', 'string', 'max:80'],
            'cta_label_bn' => ['nullable', 'string', 'max:80'],
            'image_desktop_path' => [$req, 'string', 'max:255', $image()],
            'image_mobile_path' => ['nullable', 'string', 'max:255', $image()],
            'link_url' => ['nullable', 'string', 'max:500', 'regex:'.self::LINK_PATTERN],
            'sort_order' => ['sometimes', 'integer', 'min:0', 'max:1000000'],
            'starts_at' => ['nullable', 'date'],
            'ends_at' => ['nullable', 'date'],
            'is_active' => ['sometimes', 'boolean'],
        ];
    }

    /** The end must come after the start, comparing against the stored value for whichever one the request omits. */
    protected function checkSchedule(Validator $validator, ?object $existing): void
    {
        if ($validator->errors()->isNotEmpty()) {
            return;
        }

        $data = $validator->getData();
        $start = array_key_exists('starts_at', $data) ? $data['starts_at'] : $existing?->starts_at;
        $end = array_key_exists('ends_at', $data) ? $data['ends_at'] : $existing?->ends_at;

        if ($start !== null && $end !== null && strtotime((string) $end) <= strtotime((string) $start)) {
            $validator->errors()->add('ends_at', __('The end must be after the start.'));
        }
    }
}
