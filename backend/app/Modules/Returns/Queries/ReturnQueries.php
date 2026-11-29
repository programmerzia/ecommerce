<?php

namespace App\Modules\Returns\Queries;

use App\Modules\Payments\Contracts\PaymentRefunds;
use App\Modules\Returns\Models\OrderReturn;
use App\Platform\Http\ApiException;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Database\Eloquent\Builder;

/**
 * Every read of returns for the API, relations loaded up front. Customer reads start from the owner, so another
 * customer's return is simply "not found". Admin detail also carries the return's refunds (Payments' contract) as
 * the `refunds` relation.
 */
class ReturnQueries
{
    public function __construct(private PaymentRefunds $refunds) {}

    /** @return LengthAwarePaginator<int, OrderReturn> */
    public function pageForCustomer(int $customerId, int $perPage): LengthAwarePaginator
    {
        return $this->detail()->where('customer_id', $customerId)->orderByDesc('id')->paginate($perPage);
    }

    /** @throws ApiException NOT_FOUND */
    public function ownedBy(int $customerId, string $publicId): OrderReturn
    {
        return $this->detail()->where('customer_id', $customerId)->where('public_id', $publicId)->first()
            ?? throw new ApiException('NOT_FOUND', __('Return not found.'), 404);
    }

    /** @throws ApiException NOT_FOUND */
    public function byPublicId(string $publicId): OrderReturn
    {
        return $this->detail()->where('public_id', $publicId)->first()
            ?? throw new ApiException('NOT_FOUND', __('Return not found.'), 404);
    }

    /** @throws ApiException NOT_FOUND */
    public function forAdmin(string $publicId): OrderReturn
    {
        $return = $this->byPublicId($publicId);
        $return->setRelation('refunds', $this->refunds->forReturns([$return->id])[$return->id] ?? []);

        return $return;
    }

    /**
     * @param  array{status?: string, q?: string, date_from?: string, date_to?: string}  $filters
     * @return LengthAwarePaginator<int, OrderReturn>
     */
    public function adminPage(array $filters, int $perPage): LengthAwarePaginator
    {
        return OrderReturn::query()
            ->with('items:id,return_id,quantity')
            ->when($filters['status'] ?? null, fn (Builder $q, string $v) => $q->where('status', $v))
            ->when($filters['date_from'] ?? null, fn (Builder $q, string $v) => $q->where('created_at', '>=', $v.' 00:00:00'))
            ->when($filters['date_to'] ?? null, fn (Builder $q, string $v) => $q->where('created_at', '<=', $v.' 23:59:59'))
            ->when($filters['q'] ?? null, fn (Builder $q, string $v) => $this->search($q, $v))
            ->orderByDesc('id')
            ->paginate($perPage);
    }

    private function detail(): Builder
    {
        return OrderReturn::query()->with(['items', 'images']);
    }

    /** Return number or order number (prefix), or the customer's phone (at least 4 digits). */
    private function search(Builder $query, string $term): Builder
    {
        $term = strtoupper(trim($term));
        $like = addcslashes($term, '%_\\');
        $digits = preg_replace('/\D+/', '', $term);

        return $query->where(function (Builder $q) use ($like, $digits) {
            $q->where('return_number', 'like', $like.'%')->orWhere('order_number', 'like', $like.'%');
            if (strlen($digits) >= 4 && ! str_starts_with($like, 'ORD-') && ! str_starts_with($like, 'RET-')) {
                $q->orWhere('customer_phone', 'like', '%'.ltrim($digits, '0').'%');
            }
        });
    }
}
