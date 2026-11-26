<?php

namespace App\Modules\Catalog\Models;

use App\Platform\Money\Money;
use App\Platform\Money\MoneyCast;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\SoftDeletes;

/**
 * The thing that is priced, stocked and sold. Written only through ProductWriter, which keeps
 * `combination_key`, `is_default` and the product's price range consistent.
 */
class ProductVariant extends Model
{
    use SoftDeletes;

    public const PRICE_FIELDS = ['regular_price', 'selling_price', 'purchase_cost'];

    protected $fillable = [
        'sku', 'regular_price', 'selling_price', 'purchase_cost', 'weight_grams',
        'is_default', 'is_active', 'sort_order',
    ];

    protected function casts(): array
    {
        return [
            'regular_price' => MoneyCast::class,
            'selling_price' => MoneyCast::class,
            'purchase_cost' => MoneyCast::class,
            'weight_grams' => 'integer',
            'is_default' => 'boolean',
            'is_active' => 'boolean',
            'sort_order' => 'integer',
        ];
    }

    public function product(): BelongsTo
    {
        return $this->belongsTo(Product::class);
    }

    public function attributeValues(): BelongsToMany
    {
        return $this->belongsToMany(AttributeValue::class, 'variant_attribute_values', 'variant_id', 'attribute_value_id')
            ->orderBy('attribute_values.attribute_id');
    }

    /** Whole percent off the regular price, rounded down so the discount is never overstated. */
    public static function discountPercent(Money $regular, Money $selling): int
    {
        if ($regular->poisha <= 0 || ! $regular->greaterThan($selling)) {
            return 0;
        }

        return intdiv(($regular->poisha - $selling->poisha) * 100, $regular->poisha);
    }

    /** @return array<string, array{amount: int, currency: string}|null> */
    public function priceSnapshot(): array
    {
        return array_map(fn (?Money $m) => $m?->jsonSerialize(), $this->only(self::PRICE_FIELDS));
    }
}
