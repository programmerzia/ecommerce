<?php

namespace App\Modules\Engagement\Queries;

use App\Modules\Catalog\Contracts\ProductRatings;
use App\Modules\Engagement\Enums\ReviewStatus;
use App\Modules\Engagement\Models\ProductReview;
use App\Modules\Engagement\Support\ReviewDecorator;
use App\Modules\Orders\Contracts\DeliveredOrderItems;
use App\Platform\Media\Media;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Support\Collection;

final class ReviewQueries
{
    /** @param  array<string, mixed>  $filters  validated by ListProductReviewsRequest */
    public static function forProduct(int $productId, array $filters, int $perPage): LengthAwarePaginator
    {
        $page = ProductReview::query()->where('product_id', $productId)->where('status', ReviewStatus::Approved->value)
            ->when($filters['rating'] ?? null, fn ($q, $rating) => $q->where('rating', $rating))
            ->when(true, fn ($q) => match ($filters['sort'] ?? 'newest') {
                'highest' => $q->orderByDesc('rating')->orderByDesc('id'),
                'lowest' => $q->orderBy('rating')->orderByDesc('id'),
                default => $q->orderByDesc('id'),
            })
            ->paginate($perPage);

        ReviewDecorator::decorate($page->getCollection(), withProduct: false);

        return $page;
    }

    /** @param  array<string, mixed>  $filters  validated by ListReviewsRequest */
    public static function adminList(array $filters, int $perPage): LengthAwarePaginator
    {
        $page = ProductReview::query()
            ->when($filters['status'] ?? null, fn ($q, $status) => $q->where('status', $status))
            ->when($filters['rating'] ?? null, fn ($q, $rating) => $q->where('rating', $rating))
            ->when($filters['product'] ?? null, fn ($q, $product) => $q->where('product_id', $product))
            ->when($filters['q'] ?? null, function ($q, $term) {
                $like = '%'.addcslashes($term, '\\%_').'%';
                $q->where(fn ($w) => $w->where('title', 'like', $like)->orWhere('body', 'like', $like));
            })
            ->latest('id')
            ->paginate($perPage);

        ReviewDecorator::decorate($page->getCollection(), withModerator: true);

        return $page;
    }

    /** @return array<string, int> review count per status, every status present, for the admin badges */
    public static function statusCounts(): array
    {
        $rows = ProductReview::query()->toBase()->selectRaw('status, count(*) as total')->groupBy('status')->pluck('total', 'status');

        return collect(ReviewStatus::cases())->mapWithKeys(fn ($s) => [$s->value => (int) ($rows[$s->value] ?? 0)])->all();
    }

    /** @return Collection<int, ProductReview> the customer's own reviews, newest first */
    public static function mine(int $customerId)
    {
        $reviews = ProductReview::query()->where('customer_id', $customerId)->latest('id')->get();

        return ReviewDecorator::decorate($reviews, withReviewer: false);
    }

    /**
     * Delivered lines the customer has not reviewed yet, newest order first.
     *
     * @return list<array<string, mixed>>
     */
    public static function eligible(int $customerId): array
    {
        $items = app(DeliveredOrderItems::class)->forCustomer($customerId);
        if ($items === []) {
            return [];
        }

        $reviewed = ProductReview::query()->where('customer_id', $customerId)->whereNotNull('order_item_id')
            ->whereIn('order_item_id', array_map(fn ($i) => $i->orderItemId, $items))->pluck('order_item_id')->all();
        $items = array_values(array_filter($items, fn ($i) => ! in_array($i->orderItemId, $reviewed, true)));

        $products = app(ProductRatings::class)->summaries(array_values(array_unique(array_map(fn ($i) => $i->productId, $items))));

        return array_map(fn ($i) => [
            'order_item_id' => $i->orderItemId,
            'order_number' => $i->orderNumber,
            'product' => ['id' => $i->productId, 'slug' => $products[$i->productId]['slug'] ?? null, 'name_en' => $i->nameEn, 'name_bn' => $i->nameBn],
            'variant_label_en' => $i->variantLabelEn,
            'variant_label_bn' => $i->variantLabelBn,
            'image_url' => Media::url($i->imagePath),
            'ordered_at' => $i->placedAt->toIso8601String(),
        ], $items);
    }
}
