<?php

namespace App\Modules\Catalog\Http\Requests;

use App\Modules\Catalog\Enums\ProductStatus;
use App\Platform\Http\Sorting;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/** GET /admin/products and GET /admin/products/export (the export takes the same filters). */
class ListAdminProductsRequest extends FormRequest
{
    /** Public sort key => column. */
    public const SORTS = [
        'id' => 'products.id', 'created_at' => 'products.created_at', 'updated_at' => 'products.updated_at', 'name_en' => 'products.name_en',
        'status' => 'products.status', 'min_price' => 'products.min_price', 'sold_count' => 'products.sold_count',
    ];

    public function authorize(): bool
    {
        return $this->user()->can('catalog.view');
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'q' => ['sometimes', 'string', 'max:100'],
            'status' => ['sometimes', Rule::enum(ProductStatus::class)],
            'category_id' => ['sometimes', 'integer', 'exists:categories,id'],   // includes its descendants
            'brand_id' => ['sometimes', 'integer'],
            'stock' => ['sometimes', Rule::in(['in', 'low', 'out'])],             // some variant in that state
            'min_price' => ['sometimes', 'integer', 'min:0', 'max:999999999999'],   // poisha: the product's price range reaches this high or more
            'max_price' => ['sometimes', 'integer', 'min:0', 'max:999999999999', Rule::when($this->filled('min_price'), 'gte:min_price')],
            'featured' => ['sometimes', 'boolean'],
            'sort' => Sorting::rule(self::SORTS),
            'page' => ['sometimes', 'integer', 'min:1'],
            'per_page' => ['sometimes', 'integer'],   // clamped to 1..100 by Pagination
        ];
    }
}
