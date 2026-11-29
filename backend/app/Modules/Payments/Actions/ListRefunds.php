<?php

namespace App\Modules\Payments\Actions;

use App\Modules\Identity\Contracts\StaffDirectory;
use App\Modules\Orders\Contracts\OrderDirectory;
use App\Modules\Payments\Models\Payment;
use App\Modules\Payments\Models\Refund;
use App\Modules\Payments\Support\RefundSettlement;
use App\Modules\Returns\Contracts\ReturnDirectory;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Database\Eloquent\Builder;

/** GET /admin/refunds: newest first, filtered by status, method, date (created) and order number / phone. */
class ListRefunds
{
    public function __construct(private OrderDirectory $orders, private StaffDirectory $staff, private ReturnDirectory $returnDirectory) {}

    /** @param  array{status?: string, method?: string, q?: string, date_from?: string, date_to?: string}  $filters */
    public function handle(array $filters, int $perPage): LengthAwarePaginator
    {
        $page = Refund::query()
            ->when($filters['status'] ?? null, fn (Builder $q, string $v) => $q->where('status', $v))
            ->when($filters['method'] ?? null, fn (Builder $q, string $v) => $q->where('method', $v))
            ->when($filters['date_from'] ?? null, fn (Builder $q, string $v) => $q->where('created_at', '>=', $v.' 00:00:00'))
            ->when($filters['date_to'] ?? null, fn (Builder $q, string $v) => $q->where('created_at', '<=', $v.' 23:59:59'))
            ->when($filters['q'] ?? null, fn (Builder $q, string $v) => $q->whereIn('payment_id', Payment::query()
                ->whereIn('order_id', $this->orders->idsMatching($v))->select('id')))
            ->orderByDesc('id')
            ->paginate($perPage, ['id', 'public_id', 'payment_id', 'return_id', 'amount', 'method', 'status', 'reference', 'reason', 'requested_by', 'completed_at', 'created_at']);

        $payments = Payment::query()->whereIn('id', $page->getCollection()->pluck('payment_id')->unique())->get(['id', 'public_id', 'order_id'])->keyBy('id');
        $orders = $this->orders->references($payments->pluck('order_id')->unique()->values()->all());
        $names = $this->staff->names($page->getCollection()->pluck('requested_by')->filter()->unique()->values()->all());
        $returnIds = $page->getCollection()->pluck('return_id')->filter()->unique()->values()->all();
        $returns = $this->returnDirectory->publicIds($returnIds);

        $page->setCollection($page->getCollection()->map(function (Refund $r) use ($payments, $orders, $names, $returns) {
            $payment = $payments[$r->payment_id];

            return [
                'refund' => RefundSettlement::view($r, $payment),
                'order' => $orders[$payment->order_id] ?? null,
                'return_id' => $r->return_id === null ? null : ($returns[$r->return_id] ?? null),
                'staff_name' => $r->requested_by === null ? null : ($names[$r->requested_by] ?? null),
            ];
        }));

        return $page;
    }
}
