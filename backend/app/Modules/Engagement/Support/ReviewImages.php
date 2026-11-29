<?php

namespace App\Modules\Engagement\Support;

use App\Modules\Engagement\Models\ProductReview;
use App\Modules\Engagement\Models\ReviewImage;
use App\Platform\Media\Media;
use App\Platform\Media\Upload;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Validation\ValidationException;

/** Review photos are uploads (purpose `review`) the customer made themselves; saving a review claims them. */
final class ReviewImages
{
    public const MAX = 5;

    /**
     * Makes `$uploadIds` the review's images, in that order: new uploads are claimed, dropped ones are deleted.
     * An upload must be the customer's own, purpose `review`, and either unused or already on this review.
     *
     * @param  list<string>  $uploadIds  public ids
     */
    public static function replace(ProductReview $review, Model $customer, array $uploadIds): void
    {
        $uploadIds = array_values(array_unique($uploadIds));
        $current = $review->images()->pluck('path')->all();

        $uploads = Upload::query()->whereIn('public_id', $uploadIds)->where('purpose', 'review')
            ->where('uploader_type', $customer->getMorphClass())->where('uploader_id', $customer->getKey())
            ->where(fn ($q) => $q->whereNull('attached_at')->orWhereIn('path', $current ?: ['']))
            ->get()->keyBy('public_id');

        if ($uploads->count() !== count($uploadIds)) {
            throw ValidationException::withMessages(['images' => [__('One of the images is not valid. Upload it again.')]]);
        }

        $paths = array_map(fn ($id) => $uploads[$id]->path, $uploadIds);

        foreach (array_diff($current, $paths) as $dropped) {
            ReviewImage::query()->where('review_id', $review->id)->where('path', $dropped)->delete();
            Media::delete($dropped);
        }
        foreach (array_diff($paths, $current) as $added) {
            ReviewImage::create(['review_id' => $review->id, 'path' => $added]);
        }
        Media::attach($paths);
    }

    public static function deleteAll(ProductReview $review): void
    {
        foreach ($review->images()->pluck('path') as $path) {
            Media::delete($path);
        }
    }
}
