<?php

namespace App\Modules\Catalog\Models;

use App\Modules\Catalog\Enums\ProductStatus;
use App\Platform\Money\MoneyCast;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;
use Laravel\Scout\Attributes\SearchUsingFullText;
use Laravel\Scout\Searchable;

/**
 * The thing shown on a product page. Prices live on its variants; `min_price`/`max_price`,
 * the `product_categories` rows and `vendor_id` are written only by the product Actions.
 */
class Product extends Model
{
    use Searchable;
    use SoftDeletes;

    /** Columns a request may set. vendor_id, prices, ratings and counters are deliberately absent. */
    protected $fillable = [
        'brand_id', 'category_id', 'slug', 'name_en', 'name_bn',
        'short_description_en', 'short_description_bn', 'description_en', 'description_bn',
        'status', 'is_featured', 'cod_allowed', 'weight_grams', 'meta_title_en', 'meta_title_bn', 'meta_description_en', 'meta_description_bn',
    ];

    protected function casts(): array
    {
        return [
            'status' => ProductStatus::class,
            'is_featured' => 'boolean',
            'cod_allowed' => 'boolean',
            'weight_grams' => 'integer',
            'min_price' => MoneyCast::class,
            'max_price' => MoneyCast::class,
            'rating_avg' => 'decimal:2',
            'rating_count' => 'integer',
            'sold_count' => 'integer',
            'published_at' => 'datetime',
        ];
    }

    /**
     * The one searchable document (CAT-07): `search_text` is maintained by ProductSearchText. The id is left
     * out on purpose: the database engine would also match a numeric query against it. Search code goes
     * through Support\ProductSearch, never through this method directly.
     *
     * @return array<string, mixed>
     */
    #[SearchUsingFullText(['search_text'], ['mode' => 'boolean'])]
    public function toSearchableArray(): array
    {
        return ['search_text' => $this->search_text];
    }

    /** Only public products belong in an external search engine. */
    public function shouldBeSearchable(): bool
    {
        return $this->status === ProductStatus::Active && $this->min_price !== null;
    }

    public function vendor(): BelongsTo
    {
        return $this->belongsTo(Vendor::class);
    }

    public function brand(): BelongsTo
    {
        return $this->belongsTo(Brand::class)->withTrashed();
    }

    /** The primary category (breadcrumb, card). */
    public function category(): BelongsTo
    {
        return $this->belongsTo(Category::class)->withTrashed();
    }

    /** Every category the product is listed in, the primary one included. */
    public function categories(): BelongsToMany
    {
        return $this->belongsToMany(Category::class, 'product_categories');
    }

    /** Live variants (removed ones are soft-deleted and kept for order history). */
    public function variants(): HasMany
    {
        return $this->hasMany(ProductVariant::class)->orderBy('sort_order')->orderBy('id');
    }

    public function images(): HasMany
    {
        return $this->hasMany(ProductImage::class)->orderBy('sort_order')->orderBy('id');
    }

    public function scopeActive(Builder $query): Builder
    {
        return $query->where('status', ProductStatus::Active);
    }

    /** Products listed in the category or any of its descendants (through categories.path). */
    public function scopeInCategoryTree(Builder $query, Category $category): Builder
    {
        return $query->whereIn('products.id', fn ($sub) => $sub->select('pc.product_id')
            ->from('product_categories as pc')
            ->join('categories as c', 'c.id', '=', 'pc.category_id')
            ->where(fn ($w) => $w->where('c.id', $category->id)->orWhere('c.path', 'like', $category->path.'/%')));
    }

    /** Everything the admin resource renders, eager-loaded (strict models refuse lazy loads). */
    public static function adminRelations(): array
    {
        return [
            'brand:id,slug,name_en,name_bn',
            'category:id,slug,name_en,name_bn,path',
            'categories:id,slug,name_en,name_bn',
            'variants.attributeValues.attribute:id,code,name_en,name_bn,display_type',
            'images',
        ];
    }
}
