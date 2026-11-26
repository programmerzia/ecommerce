<?php

namespace App\Modules\Catalog\Http\Requests;

use App\Modules\Catalog\Queries\ProductListing;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/** Query string of GET /products (API_CONTRACT §5.12). Public: no authorisation. */
class ListProductsRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'q' => ['nullable', 'string', 'max:100'],   // search text (CAT-07)
            'category' => ['nullable', 'string', 'max:255'],
            'brand' => ['nullable', 'string', 'max:500'],
            'min_price' => ['nullable', 'integer', 'min:0'],
            'max_price' => ['nullable', 'integer', 'min:0'],
            'in_stock' => ['nullable', 'boolean'],
            'on_sale' => ['nullable', 'boolean'],
            'featured' => ['nullable', 'boolean'],
            'rating' => ['nullable', 'numeric', 'min:0', 'max:5'],
            'attr' => ['nullable', 'array', 'max:10'],
            'attr.*' => ['nullable', 'string', 'max:500'],
            'sort' => ['nullable', Rule::in(ProductListing::SORTS)],
            'page' => ['nullable', 'integer', 'min:1'],
            'per_page' => ['nullable', 'integer', 'min:1'],
        ];
    }

    /**
     * Normalised filters for ProductListing. `attr[color]=red,blue` and `attr[color][]=red` both work.
     *
     * @return array<string, mixed>
     */
    public function filters(): array
    {
        $attr = [];
        foreach ((array) $this->input('attr', []) as $code => $values) {
            $list = $this->csv($values);
            if ($list !== []) {
                $attr[(string) $code] = $list;
            }
        }

        return [
            'q' => $this->filled('q') ? trim((string) $this->input('q')) : null,
            'category' => $this->filled('category') ? (string) $this->input('category') : null,
            'brand' => $this->csv($this->input('brand')),
            'min_price' => $this->filled('min_price') ? $this->integer('min_price') : null,
            'max_price' => $this->filled('max_price') ? $this->integer('max_price') : null,
            'in_stock' => $this->boolean('in_stock'),
            'on_sale' => $this->boolean('on_sale'),
            'featured' => $this->boolean('featured'),
            'rating' => $this->filled('rating') ? (float) $this->input('rating') : null,
            'attr' => $attr,
            'sort' => $this->filled('sort') ? (string) $this->input('sort') : null,   // null: default sort, or best match when `q` is set
        ];
    }

    /** @return list<string> */
    private function csv(mixed $value): array
    {
        $items = is_array($value) ? $value : explode(',', (string) $value);

        return array_values(array_filter(array_map(fn ($v) => trim((string) $v), $items), fn ($v) => $v !== ''));
    }
}
