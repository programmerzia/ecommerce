<?php

namespace App\Modules\Promotions\Http\Requests;

use App\Modules\Catalog\Contracts\ProductCatalog;
use App\Modules\Promotions\Enums\CouponType;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

/**
 * Field rules shared by create and update. Money arrives as integer poisha. The type-specific fields are judged
 * on the coupon as it will be after the write (the stored values merged with the input), so a PATCH may send
 * only what changes.
 */
trait CouponFields
{
    protected function prepareForValidation(): void
    {
        if (is_string($this->input('code'))) {
            $this->merge(['code' => strtoupper(trim($this->input('code')))]);
        }
    }

    /** @return array<string, mixed> */
    protected function fieldRules(bool $creating, ?int $ignoreId = null): array
    {
        $req = $creating ? 'required' : 'sometimes';

        return [
            'code' => [$req, 'string', 'min:3', 'max:40', 'regex:/^[A-Z0-9_-]+$/', Rule::unique('coupons', 'code')->ignore($ignoreId)],
            'name_en' => [$req, 'string', 'max:150'],
            'name_bn' => [$req, 'string', 'max:150'],
            'description_en' => ['sometimes', 'nullable', 'string', 'max:500'],
            'description_bn' => ['sometimes', 'nullable', 'string', 'max:500'],
            'type' => [$req, Rule::enum(CouponType::class)],
            'value' => ['sometimes', 'nullable', 'integer', 'min:1', 'max:99999999999'],
            'value_bps' => ['sometimes', 'nullable', 'integer', 'min:1', 'max:10000'],
            'max_discount_amount' => ['sometimes', 'nullable', 'integer', 'min:1', 'max:99999999999'],
            'min_order_amount' => ['sometimes', 'integer', 'min:0', 'max:99999999999'],
            'usage_limit' => ['sometimes', 'nullable', 'integer', 'min:1', 'max:4000000000'],
            'usage_limit_per_customer' => ['sometimes', 'nullable', 'integer', 'min:1', 'max:4000000000'],
            'first_order_only' => ['sometimes', 'boolean'],
            'is_public' => ['sometimes', 'boolean'],
            'is_active' => ['sometimes', 'boolean'],
            'starts_at' => ['sometimes', 'nullable', 'date'],
            'ends_at' => ['sometimes', 'nullable', 'date'],
            'product_ids' => ['sometimes', 'array', 'max:500'],
            'product_ids.*' => ['integer', 'min:1', 'distinct'],
            'category_ids' => ['sometimes', 'array', 'max:200'],
            'category_ids.*' => ['integer', 'min:1', 'distinct'],
        ];
    }

    /**
     * @param  array<string, mixed>  $current  the stored values (empty on create)
     */
    protected function checkConsistency(Validator $v, array $current): void
    {
        if ($v->errors()->isNotEmpty()) {
            return;
        }
        $data = array_replace($current, $v->getData());
        $type = CouponType::tryFrom((string) ($data['type'] ?? ''));

        if ($type === CouponType::Fixed && empty($data['value'])) {
            $v->errors()->add('value', __('A fixed coupon needs the amount off (value, in poisha).'));
        }
        if ($type === CouponType::Percentage && empty($data['value_bps'])) {
            $v->errors()->add('value_bps', __('A percentage coupon needs value_bps (1000 = 10%).'));
        }
        if ($type !== CouponType::Fixed && $this->filled('value')) {
            $v->errors()->add('value', __('Only a fixed coupon takes a value.'));
        }
        if ($type !== CouponType::Percentage && ($this->filled('value_bps') || $this->filled('max_discount_amount'))) {
            $v->errors()->add($this->filled('value_bps') ? 'value_bps' : 'max_discount_amount', __('Only a percentage coupon takes value_bps and max_discount_amount.'));
        }

        $starts = $data['starts_at'] ?? null;
        $ends = $data['ends_at'] ?? null;
        if ($starts !== null && $ends !== null && strtotime((string) $ends) <= strtotime((string) $starts)) {
            $v->errors()->add('ends_at', __('The end must be after the start.'));
        }

        $used = (int) ($current['used_count'] ?? 0);
        if (array_key_exists('usage_limit', $v->getData()) && $this->input('usage_limit') !== null && (int) $this->input('usage_limit') < $used) {
            $v->errors()->add('usage_limit', __('The usage limit cannot be below the :count uses already made.', ['count' => $used]));
        }

        $catalog = app(ProductCatalog::class);
        $products = array_map('intval', (array) $this->input('product_ids', []));
        if (($missing = array_diff($products, $catalog->existingProductIds($products))) !== []) {
            $v->errors()->add('product_ids', __('Unknown product ids: :ids', ['ids' => implode(', ', $missing)]));
        }
        $categories = array_map('intval', (array) $this->input('category_ids', []));
        if (($missing = array_diff($categories, $catalog->existingCategoryIds($categories))) !== []) {
            $v->errors()->add('category_ids', __('Unknown category ids: :ids', ['ids' => implode(', ', $missing)]));
        }
    }
}
