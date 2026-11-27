<?php

namespace App\Modules\Orders\Jobs;

use App\Modules\Orders\Models\OrderItem;
use App\Platform\Media\Media;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;

/**
 * Copies each item's Catalog image (and thumbnail) to the order-owned path already written in
 * `order_items.image_path`, so the order keeps its picture when Catalog deletes the image. Dispatched after
 * the order commits (file storage may be remote: never inside the transaction). Safe to run twice: an existing
 * copy is kept. When the source is already gone the item's `image_path` is set to null.
 */
class CopyOrderItemImages implements ShouldQueue
{
    use Dispatchable, InteractsWithQueue, Queueable;

    public int $tries = 5;

    /** @param  list<array{item_id: int, from: string, to: string}>  $copies */
    public function __construct(public array $copies) {}

    public function handle(): void
    {
        foreach ($this->copies as $copy) {
            if (! Media::copy($copy['from'], $copy['to'])) {
                OrderItem::query()->whereKey($copy['item_id'])->where('image_path', $copy['to'])->update(['image_path' => null]);
            }
        }
    }
}
