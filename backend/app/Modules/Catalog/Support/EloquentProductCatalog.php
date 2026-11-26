<?php

namespace App\Modules\Catalog\Support;

use App\Modules\Catalog\Contracts\NotSellableReason;
use App\Modules\Catalog\Contracts\ProductCatalog;
use App\Modules\Catalog\Contracts\VariantSnapshot;
use App\Modules\Catalog\Enums\ProductStatus;
use App\Modules\Catalog\Http\Resources\PublicProductCardResource;
use App\Modules\Catalog\Models\ProductVariant;
use App\Modules\Catalog\Queries\ProductCards;
use Illuminate\Database\Query\Builder;
use Illuminate\Support\Facades\DB;

/** Four queries for any number of ids: variants, their products, their attribute values, the products' images. */
class EloquentProductCatalog implements ProductCatalog
{
    public function __construct(private PriceResolver $prices) {}

    public function variantsForSale(array $variantIds): array
    {
        $ids = array_values(array_unique(array_map('intval', $variantIds)));
        if ($ids === []) {
            return [];
        }

        $variants = ProductVariant::query()
            ->whereIn('id', $ids)
            ->with([
                'product' => fn ($q) => $q->withTrashed(),
                'product.images:id,product_id,variant_id,path,sort_order',
                'attributeValues:attribute_values.id,attribute_values.attribute_id,attribute_values.value_en,attribute_values.value_bn',
            ])
            ->get();

        $snapshots = [];
        foreach ($variants as $variant) {
            $product = $variant->product;
            $images = $product->images;   // ordered by sort_order, id
            $image = $images->firstWhere('variant_id', $variant->id) ?? $images->first();

            $reason = match (true) {
                $product->trashed() => NotSellableReason::ProductDeleted,
                $product->status !== ProductStatus::Active => NotSellableReason::ProductNotActive,
                ! $variant->is_active => NotSellableReason::VariantInactive,
                default => null,
            };

            $snapshots[$variant->id] = new VariantSnapshot(
                variantId: $variant->id,
                productId: $product->id,
                productSlug: $product->slug,
                sku: $variant->sku,
                nameEn: $product->name_en,
                nameBn: $product->name_bn,
                variantLabelEn: $variant->attributeValues->pluck('value_en')->implode(' / '),
                variantLabelBn: $variant->attributeValues->pluck('value_bn')->implode(' / '),
                imagePath: $image?->path,
                unitPrice: $this->prices->effectivePrice($variant),
                regularPrice: $variant->regular_price,
                purchaseCost: $variant->purchase_cost,
                weightGrams: $variant->weight_grams ?? $product->weight_grams,
                codAllowed: $product->cod_allowed,
                vendorId: $product->vendor_id,
                sellable: $reason === null,
                notSellableReason: $reason,
            );
        }

        return $snapshots;
    }

    public function liveVariantIds(int $afterId, int $limit): array
    {
        return ProductVariant::query()->where('id', '>', $afterId)->orderBy('id')->limit($limit)
            ->pluck('id')->map(fn ($id) => (int) $id)->all();
    }

    public function liveVariantIdsQuery(?string $text = null): Builder
    {
        $query = DB::table('product_variants as v')->whereNull('v.deleted_at')->select('v.id');

        $text = $text === null ? '' : trim($text);
        if ($text !== '') {
            $like = '%'.addcslashes($text, '\\%_').'%';
            $query->where(fn ($w) => $w
                ->where('v.sku', 'like', $like)
                ->orWhereIn('v.product_id', fn ($products) => $products->from('products')->select('id')
                    ->where(fn ($n) => $n->where('name_en', 'like', $like)->orWhere('name_bn', 'like', $like))));
        }

        return $query;
    }

    public function publicCards(array $productIds): array
    {
        $cards = [];
        foreach (ProductCards::forIds($productIds) as $product) {
            $cards[$product->id] = PublicProductCardResource::make($product)->resolve();
        }

        return $cards;
    }
}
