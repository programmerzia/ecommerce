<?php

namespace App\Modules\Inventory\Http\Controllers\Admin;

use App\Modules\Inventory\Actions\AdjustStock;
use App\Modules\Inventory\Actions\BulkAdjustStock;
use App\Modules\Inventory\Actions\ImportStock;
use App\Modules\Inventory\Actions\ListAllStockMovements;
use App\Modules\Inventory\Actions\ListInventory;
use App\Modules\Inventory\Actions\ListStockMovements;
use App\Modules\Inventory\Actions\ReceiveStock;
use App\Modules\Inventory\Actions\SetLowStockThreshold;
use App\Modules\Inventory\Contracts\RestockReason;
use App\Modules\Inventory\Http\Requests\AdjustStockRequest;
use App\Modules\Inventory\Http\Requests\BulkAdjustStockRequest;
use App\Modules\Inventory\Http\Requests\ImportStockRequest;
use App\Modules\Inventory\Http\Requests\ListAllStockMovementsRequest;
use App\Modules\Inventory\Http\Requests\ListInventoryRequest;
use App\Modules\Inventory\Http\Requests\ListStockMovementsRequest;
use App\Modules\Inventory\Http\Requests\ReceiveStockRequest;
use App\Modules\Inventory\Http\Requests\UpdateLowStockThresholdRequest;
use App\Modules\Inventory\Http\Resources\AdminStockMovementResource;
use App\Modules\Inventory\Http\Resources\InventoryRowResource;
use App\Modules\Inventory\Http\Resources\StockLevelResource;
use App\Modules\Inventory\Http\Resources\StockMovementResource;
use App\Platform\Http\ApiResponse;
use App\Platform\Http\Pagination;
use Illuminate\Http\JsonResponse;

class InventoryController
{
    public function index(ListInventoryRequest $request, ListInventory $action): JsonResponse
    {
        $filters = $request->safe()->only(['q', 'sort']) + [
            'low_stock' => $request->boolean('low_stock'),
            'out_of_stock' => $request->boolean('out_of_stock'),
        ];

        return ApiResponse::paginated($action->handle($filters, Pagination::perPage($request)), InventoryRowResource::class);
    }

    public function movements(ListStockMovementsRequest $request, int $variantId, ListStockMovements $action): JsonResponse
    {
        return ApiResponse::paginated($action->handle($variantId, Pagination::perPage($request)), StockMovementResource::class);
    }

    public function allMovements(ListAllStockMovementsRequest $request, ListAllStockMovements $action): JsonResponse
    {
        return ApiResponse::paginated($action->handle($request->validated(), Pagination::perPage($request)), AdminStockMovementResource::class);
    }

    public function bulkAdjust(BulkAdjustStockRequest $request, BulkAdjustStock $action): JsonResponse
    {
        return ApiResponse::success($action->handle($request->validated('items'), $request->user()->id), __('Bulk action finished'));
    }

    public function import(ImportStockRequest $request, ImportStock $action): JsonResponse
    {
        $dryRun = $request->boolean('dry_run');
        $report = $action->handle($request->file('file')->getRealPath(), $request->input('mode'), $dryRun, $request->user()->id);

        return ApiResponse::success($report, $dryRun ? __('Import checked, nothing was changed') : __('Import finished'));
    }

    public function restock(ReceiveStockRequest $request, int $variantId, ReceiveStock $action): JsonResponse
    {
        $data = $request->validated();
        $level = $action->handle($variantId, (int) $data['quantity'], RestockReason::from($data['reason']), $data['note'] ?? null, $request->user()->id);

        return ApiResponse::success(StockLevelResource::make($level), __('Stock received'));
    }

    public function adjust(AdjustStockRequest $request, int $variantId, AdjustStock $action): JsonResponse
    {
        $data = $request->validated();
        $level = $action->handle($variantId, (int) $data['delta'], $data['reason'], $request->user()->id);

        return ApiResponse::success(StockLevelResource::make($level), __('Stock adjusted'));
    }

    public function updateThreshold(UpdateLowStockThresholdRequest $request, int $variantId, SetLowStockThreshold $action): JsonResponse
    {
        $row = $action->handle($variantId, $request->validated()['low_stock_threshold']);

        return ApiResponse::success([
            'variant_id' => $row->variant_id,
            'low_stock_threshold' => $row->low_stock_threshold,
        ], __('Low-stock threshold saved'));
    }
}
