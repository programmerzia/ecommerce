<?php

namespace App\Modules\Catalog\Jobs;

use App\Modules\Catalog\Support\ProductSearchText;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Illuminate\Support\Facades\DB;

/** After a brand or category is renamed: rebuild the search text of every product that shows its name. */
class RefreshProductSearchText implements ShouldQueue
{
    use Queueable;

    /** @param  'brand'|'category'  $source */
    public function __construct(public string $source, public int $id)
    {
        $this->afterCommit();
    }

    public static function forBrand(int $id): void
    {
        static::dispatch('brand', $id);
    }

    public static function forCategory(int $id): void
    {
        static::dispatch('category', $id);
    }

    public function handle(): void
    {
        $ids = $this->source === 'brand'
            ? DB::table('products')->where('brand_id', $this->id)
            : DB::table('product_categories')->where('category_id', $this->id);

        $ids->orderBy($this->source === 'brand' ? 'id' : 'product_id')
            ->pluck($this->source === 'brand' ? 'id' : 'product_id')
            ->chunk(200)
            ->each(fn ($chunk) => ProductSearchText::refresh($chunk->all()));
    }
}
