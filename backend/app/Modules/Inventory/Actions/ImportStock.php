<?php

namespace App\Modules\Inventory\Actions;

use App\Modules\Catalog\Contracts\ProductCatalog;
use App\Modules\Inventory\Models\Inventory;
use App\Modules\Inventory\Models\InventoryLocation;
use App\Platform\Http\ApiException;
use App\Platform\Support\Csv;
use Throwable;

/**
 * CSV stock import (INV-06 reduced): columns `sku`, `quantity`. Mode `set` makes on hand equal to the quantity,
 * `add` adds the quantity (it may be negative). Every row is checked first; with `dry_run` nothing is written.
 * A real run applies each valid row through AdjustStock (own transaction, ledger row, audit row) and reports the
 * rows that failed: rows are independent, so one bad row never blocks the others.
 */
class ImportStock
{
    private const MAX_ROWS = 2000;

    public function __construct(private ProductCatalog $catalog, private AdjustStock $adjust) {}

    /** @return array<string, mixed> */
    public function handle(string $path, string $mode, bool $dryRun, int $staffId): array
    {
        $csv = Csv::read($path, self::MAX_ROWS);
        foreach (['sku', 'quantity'] as $column) {
            if (! in_array($column, $csv['headers'], true)) {
                throw new ApiException('VALIDATION_FAILED', __('The file needs the columns sku and quantity.'), 422, ['file' => [__('The file needs the columns sku and quantity.')]]);
            }
        }

        $variants = array_change_key_case($this->catalog->variantIdsBySku(array_column(array_column($csv['rows'], 'data'), 'sku')), CASE_LOWER);
        $locationId = InventoryLocation::query()->where('code', InventoryLocation::MAIN)->value('id');
        $onHand = Inventory::query()->where('location_id', $locationId)->whereIn('variant_id', array_values($variants))->pluck('on_hand', 'variant_id');

        $rows = [];
        $seen = [];
        foreach ($csv['rows'] as $line) {
            $sku = $line['data']['sku'];
            $raw = $line['data']['quantity'];
            $variantId = $variants[strtolower($sku)] ?? null;
            $report = ['row' => $line['row'], 'sku' => $sku, 'quantity' => $raw, 'variant_id' => $variantId, 'current' => null, 'new' => null, 'status' => 'ok', 'code' => null, 'message' => null];

            if ($sku === '' || ! preg_match('/^-?\d{1,9}$/', $raw) || ($mode === 'set' && (int) $raw < 0)) {
                $rows[] = $this->failed($report, __('The quantity must be a whole number (not negative when setting the count).'));
            } elseif ($variantId === null) {
                $rows[] = $this->failed($report, __('No variant has this SKU.'));
            } elseif (isset($seen[$variantId])) {
                $rows[] = $this->failed($report, __('This SKU appears twice in the file.'));
            } else {
                $seen[$variantId] = true;
                $current = (int) ($onHand[$variantId] ?? 0);
                $new = $mode === 'set' ? (int) $raw : $current + (int) $raw;
                $report['current'] = $current;
                $report['new'] = $new;
                if ($new < 0) {
                    $report = $this->failed($report, __('Stock cannot go below zero.'));
                } elseif ($new === $current) {
                    $report['status'] = 'unchanged';
                }
                $rows[] = $report;
            }
        }

        $applied = 0;
        if (! $dryRun) {
            foreach ($rows as &$r) {
                if ($r['status'] !== 'ok') {
                    continue;
                }
                try {
                    $this->adjust->handle($r['variant_id'], $r['new'] - $r['current'], __('Stock import (:mode)', ['mode' => $mode]), $staffId);
                    $r['status'] = 'applied';
                    $applied++;
                } catch (ApiException $e) {
                    $r = $this->failed($r, $e->getMessage(), $e->errorCode);
                } catch (Throwable $e) {
                    report($e);
                    $r = $this->failed($r, __('Something went wrong'));
                }
            }
            unset($r);
        }

        $statuses = array_count_values(array_column($rows, 'status'));

        return [
            'dry_run' => $dryRun,
            'mode' => $mode,
            'total' => count($rows),
            'valid' => ($statuses['ok'] ?? 0) + ($statuses['applied'] ?? 0),
            'unchanged' => $statuses['unchanged'] ?? 0,
            'invalid' => $statuses['error'] ?? 0,
            'applied' => $applied,
            'rows' => $rows,
        ];
    }

    /**
     * @param  array<string, mixed>  $report
     * @return array<string, mixed>
     */
    private function failed(array $report, string $message, ?string $code = 'INVALID_ROW'): array
    {
        return [...$report, 'status' => 'error', 'code' => $code, 'message' => $message];
    }
}
