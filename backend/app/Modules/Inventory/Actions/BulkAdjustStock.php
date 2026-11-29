<?php

namespace App\Modules\Inventory\Actions;

use App\Platform\Http\BulkResult;

/** Many manual corrections at once: each goes through AdjustStock (own transaction, ledger row, audit row). */
class BulkAdjustStock
{
    public function __construct(private AdjustStock $adjust) {}

    /**
     * @param  list<array{variant_id: int, quantity: int, reason: string}>  $items
     * @return array<string, mixed> see BulkResult; each result's `id` is the variant id
     */
    public function handle(array $items, int $staffId): array
    {
        $byVariant = collect($items)->keyBy('variant_id');

        return BulkResult::run('adjust', $byVariant->keys()->map(fn ($id) => (int) $id)->all(), function (int $variantId) use ($byVariant, $staffId) {
            $item = $byVariant[$variantId];
            $level = $this->adjust->handle($variantId, (int) $item['quantity'], $item['reason'], $staffId);

            return __('On hand is now :count', ['count' => $level->onHand]);
        });
    }
}
