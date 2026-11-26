<?php

namespace App\Modules\Catalog\Console;

use App\Modules\Catalog\Support\ProductSearchText;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;

/** Rebuilds `products.search_text` for every product and pushes it to the search engine (after import, or when switching engine). */
class ReindexProductSearch extends Command
{
    protected $signature = 'catalog:search-reindex';

    protected $description = 'Rebuild the product search text and re-index it in the configured Scout engine';

    public function handle(): int
    {
        $count = 0;
        DB::table('products')->whereNull('deleted_at')->orderBy('id')->select('id')->chunkById(200, function ($rows) use (&$count) {
            ProductSearchText::refresh($rows->pluck('id')->all());
            $count += $rows->count();
        });

        $this->info("Search text rebuilt for {$count} products.");

        return self::SUCCESS;
    }
}
