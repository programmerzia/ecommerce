<?php

namespace App\Modules\Orders\Queries;

use App\Modules\Orders\Http\Requests\ListAdminOrdersRequest;
use App\Modules\Orders\Models\Order;
use App\Modules\Orders\Models\OrderAddress;
use App\Modules\Orders\Models\OrderRiskCheck;
use App\Modules\Payments\Contracts\OrderPayments;
use App\Modules\Payments\Contracts\PaymentRefunds;
use App\Modules\Payments\Contracts\PaymentStatus;
use App\Modules\Returns\Contracts\ReturnEligibility;
use App\Modules\Shipping\Contracts\OrderShipments;
use App\Platform\Http\ApiException;
use App\Platform\Http\Sorting;
use App\Platform\Money\Money;
use App\Platform\Support\BdPhone;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Collection;

/**
 * Every read of orders for the API, with the relations the resources need loaded up front (strict models: no
 * lazy loading), each order's payment (from Payments' contract) set as the `payment` relation and its
 * shipments (from Shipping's contract, a list of ShipmentView) as the `shipments` relation.
 * Customer reads always start from the owner or the guest proof, so another customer's order is simply "not found".
 */
class OrderQueries
{
    public function __construct(
        private OrderPayments $payments,
        private OrderShipments $shipments,
        private ReturnEligibility $returns,
        private PaymentRefunds $refunds,
    ) {}

    /** @throws ApiException NOT_FOUND when the order does not exist or is not this customer's */
    public function ownedBy(int $customerId, string $publicId): Order
    {
        $order = $this->detailQuery()->where('customer_id', $customerId)->where('public_id', $publicId)->first();

        return $this->found($order);
    }

    /**
     * Guest proof: the order number and the phone it was placed with. One generic NOT_FOUND whichever is wrong
     * (or malformed), so the answer never says which half was right.
     *
     * @throws ApiException NOT_FOUND
     */
    public function byProof(string $orderNumber, string $phone): Order
    {
        $normalised = BdPhone::normalize($phone);
        $order = $normalised === null ? null
            : $this->detailQuery()->where('order_number', strtoupper(trim($orderNumber)))->where('customer_phone', $normalised)->first();

        if ($order === null) {
            throw new ApiException('NOT_FOUND', __('No order matches those details.'), 404);
        }

        return $this->withReturns($this->withShipments($this->withPayments(collect([$order])))->first());
    }

    /** @return LengthAwarePaginator<int, Order> */
    public function pageForCustomer(int $customerId, int $perPage): LengthAwarePaginator
    {
        $page = Order::query()
            ->where('customer_id', $customerId)
            ->with(['items:id,order_id,sku,name_en,name_bn,variant_label_en,variant_label_bn,image_path,quantity', 'history:id,order_id,machine,from_status,to_status,note,created_at'])
            ->orderByDesc('placed_at')->orderByDesc('id')
            ->paginate($perPage, $this->summaryColumns());

        $this->withPayments($page->getCollection());
        $this->withShipments($page->getCollection());

        return $page;
    }

    /**
     * @param  array{status?: string, payment_method?: string, payment_status?: string, zone?: string, date_from?: string, date_to?: string, q?: string, needs_review?: bool, district_id?: int, courier?: string, has_shipment?: bool, coupon_code?: string, min_total?: int, max_total?: int, sort?: string}  $filters
     * @return LengthAwarePaginator<int, Order>
     */
    public function adminPage(array $filters, int $perPage): LengthAwarePaginator
    {
        $query = Order::query()
            ->with(['history:id,order_id,machine,from_status,to_status,note,created_at', 'risk'])
            ->withSum('items as item_count', 'quantity')
            ->when($filters['needs_review'] ?? null, fn (Builder $q) => $q->whereIn('id', OrderRiskCheck::query()->needingReview()->select('order_id')))
            ->when($filters['status'] ?? null, fn (Builder $q, string $v) => $q->where('status', $v))
            ->when($filters['payment_method'] ?? null, fn (Builder $q, string $v) => $q->where('payment_method', $v))
            ->when($filters['payment_status'] ?? null, fn (Builder $q, string $v) => $q->whereIn('id', $this->payments->orderIdsWithStatus(PaymentStatus::from($v))))
            ->when($filters['zone'] ?? null, fn (Builder $q, string $v) => $q->where('delivery_zone_code', $v))
            ->when($filters['date_from'] ?? null, fn (Builder $q, string $v) => $q->where('placed_at', '>=', $v.' 00:00:00'))
            ->when($filters['date_to'] ?? null, fn (Builder $q, string $v) => $q->where('placed_at', '<=', $v.' 23:59:59'))
            ->when($filters['q'] ?? null, fn (Builder $q, string $v) => $this->search($q, $v))
            ->when($filters['district_id'] ?? null, fn (Builder $q, int $v) => $q->whereIn('id', OrderAddress::query()->where('district_id', $v)->select('order_id')))
            ->when($filters['courier'] ?? null, fn (Builder $q, string $v) => $q->whereIn('id', $this->shipments->orderIdsWithShipments($v)))
            ->when(array_key_exists('has_shipment', $filters), fn (Builder $q) => $filters['has_shipment']
                ? $q->whereIn('id', $this->shipments->orderIdsWithShipments())
                : $q->whereNotIn('id', $this->shipments->orderIdsWithShipments()))
            ->when($filters['coupon_code'] ?? null, fn (Builder $q, string $v) => $q->where('coupon_code', strtoupper(trim($v))))
            ->when(isset($filters['min_total']), fn (Builder $q) => $q->where('grand_total', '>=', Money::fromPoisha((int) $filters['min_total'])->toDecimal()))
            ->when(isset($filters['max_total']), fn (Builder $q) => $q->where('grand_total', '<=', Money::fromPoisha((int) $filters['max_total'])->toDecimal()));
        Sorting::apply($query, $filters['sort'] ?? null, ListAdminOrdersRequest::SORTS, '-placed_at');
        $page = $query->paginate($perPage, [...$this->summaryColumns(), 'customer_name', 'customer_phone', 'delivery_zone_code', 'channel']);

        $this->withPayments($page->getCollection());

        return $page;
    }

    /** @throws ApiException NOT_FOUND */
    public function forAdmin(string $publicId): Order
    {
        $order = $this->detailQuery()->with(['notes:id,order_id,staff_id,body,created_at', 'risk'])->where('public_id', $publicId)->first();

        return $this->found($order);
    }

    /** The detail view of an order: its items, frozen address, whole history and payment. */
    public function reload(Order $order, bool $withNotes = false): Order
    {
        $query = $this->detailQuery();
        if ($withNotes) {
            $query->with('notes:id,order_id,staff_id,body,created_at');
        }

        return $this->found($query->where('public_id', $order->public_id)->first());
    }

    private function detailQuery(): Builder
    {
        return Order::query()->with([
            'items:id,order_id,product_id,variant_id,sku,name_en,name_bn,variant_label_en,variant_label_bn,image_path,quantity,unit_price,discount_amount,tax_amount,line_total',
            'address',
            'history:id,order_id,machine,from_status,to_status,actor_type,actor_id,note,created_at',
        ]);
    }

    private function found(?Order $order): Order
    {
        if ($order === null) {
            throw new ApiException('NOT_FOUND', __('Order not found.'), 404);
        }

        return $this->withReturns($this->withShipments($this->withPayments(collect([$order])))->first());
    }

    /**
     * The detail views' return window (`returnWindow`, from Returns' contract: `return_eligible_until` and each line's
     * `returnable_quantity`) and refunds (`refunds`, a list of Payments' RefundView).
     */
    private function withReturns(Order $order): Order
    {
        $order->setRelation('returnWindow', $this->returns->forOrder($order->id));
        $order->setRelation('refunds', $this->refunds->forOrders([$order->id])[$order->id] ?? []);

        return $order;
    }

    /** @return list<string> */
    private function summaryColumns(): array
    {
        return ['id', 'public_id', 'order_number', 'status', 'payment_method', 'grand_total', 'placed_at', 'cancelled_at'];
    }

    /**
     * @param  Collection<int, Order>  $orders
     * @return Collection<int, Order>
     */
    private function withPayments(Collection $orders): Collection
    {
        $payments = $this->payments->forOrders($orders->pluck('id')->all());
        foreach ($orders as $order) {
            $order->setRelation('payment', $payments[$order->id] ?? null);
        }

        return $orders;
    }

    /**
     * @param  Collection<int, Order>  $orders
     * @return Collection<int, Order>
     */
    private function withShipments(Collection $orders): Collection
    {
        $shipments = $this->shipments->forOrders($orders->pluck('id')->all());
        foreach ($orders as $order) {
            $order->setRelation('shipments', $shipments[$order->id] ?? []);
        }

        return $orders;
    }

    private function search(Builder $query, string $term): Builder
    {
        $term = trim($term);
        $like = addcslashes($term, '%_\\');
        $digits = preg_replace('/\D+/', '', $term);

        return $query->where(function (Builder $q) use ($like, $digits) {
            $q->where('order_number', 'like', strtoupper($like).'%')
                ->orWhere('customer_name', 'like', '%'.$like.'%');
            if (strlen($digits) >= 4) {
                $q->orWhere('customer_phone', 'like', '%'.ltrim($digits, '0').'%');
            }
        });
    }
}
