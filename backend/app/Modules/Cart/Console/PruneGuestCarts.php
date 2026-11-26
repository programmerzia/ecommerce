<?php

namespace App\Modules\Cart\Console;

use App\Modules\Cart\Models\Cart;
use Illuminate\Console\Command;

/** Deletes guest carts (never customer carts) with no write for `cart.guest_prune_days` days. Their lines go with them. Scheduled daily (CRT-06). */
class PruneGuestCarts extends Command
{
    protected $signature = 'cart:prune-guest {--days= : Idle days (default config cart.guest_prune_days)}';

    protected $description = 'Delete guest carts that have been idle for 30 days';

    public function handle(): int
    {
        $days = (int) ($this->option('days') ?? config('cart.guest_prune_days'));
        $cutoff = now()->subDays($days);
        $deleted = 0;

        // Batches by primary key keep each delete short on a large table.
        do {
            $ids = Cart::query()->whereNull('customer_id')->where('last_activity_at', '<', $cutoff)->limit(500)->pluck('id');
            $deleted += $ids->isEmpty() ? 0 : Cart::query()->whereIn('id', $ids)->whereNull('customer_id')->delete();
        } while ($ids->isNotEmpty());

        $this->info("Deleted {$deleted} guest cart(s) idle for {$days} days or more.");

        return self::SUCCESS;
    }
}
