<?php

namespace App\Modules\Returns\Actions;

use App\Modules\Orders\Contracts\Actor;
use App\Modules\Orders\Contracts\OrderHistory;
use App\Modules\Orders\Contracts\OrderReturnSource;
use App\Modules\Orders\Contracts\ReturnableOrder;
use App\Modules\Returns\Contracts\ReturnStatus;
use App\Modules\Returns\Events\ReturnRequested;
use App\Modules\Returns\Models\OrderReturn;
use App\Modules\Returns\Models\ReturnImage;
use App\Modules\Returns\Models\ReturnItem;
use App\Modules\Returns\Support\DeliveryRefund;
use App\Modules\Returns\Support\EligibilityReader;
use App\Modules\Returns\Support\RefundCalculator;
use App\Modules\Returns\Support\ReturnNumber;
use App\Platform\Audit\Audit;
use App\Platform\Http\ApiException;
use App\Platform\Media\Media;
use App\Platform\Money\Money;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Facades\DB;

/**
 * RET-01, POST /orders/{id}/returns (customer) and POST /orders/returns (guest proof).
 *
 *   BEGIN
 *     lock the order row (Orders' OrderReturnSource)       -> NOT_FOUND
 *     delivered? (a delivered shipment, through Shipping)  -> ORDER_NOT_DELIVERED
 *     now <= delivered_at + return_window_days             -> RETURN_WINDOW_CLOSED
 *     per line: quantity <= delivered - held by returns     -> RETURN_QUANTITY_EXCEEDED
 *     return + items (refund estimate from the snapshot) + images, history row, audit
 *   COMMIT, then ReturnRequested
 *
 * The order row lock serialises two requests for the same order, so they cannot both take the last unit.
 */
class RequestReturn
{
    private const NUMBER_ATTEMPTS = 5;

    public function __construct(private OrderReturnSource $orders, private EligibilityReader $eligibility, private OrderHistory $history) {}

    /** @param  array<string, mixed>  $data  StoreReturnRequest::payload() */
    public function forCustomer(int $customerId, string $orderPublicId, array $data): OrderReturn
    {
        return $this->create(function () use ($customerId, $orderPublicId) {
            $order = $this->orders->find($orderPublicId, lock: true);

            return $order !== null && $order->customerId === $customerId ? $order : null;
        }, $data, Actor::customer($customerId));
    }

    /** @param  array<string, mixed>  $data */
    public function forGuest(string $orderNumber, string $phone, array $data): OrderReturn
    {
        return $this->create(fn () => $this->orders->findByProof($orderNumber, $phone, lock: true), $data, Actor::customer(null));
    }

    /**
     * @param  callable(): ?ReturnableOrder  $find  locks the order row
     * @param  array<string, mixed>  $data
     */
    private function create(callable $find, array $data, Actor $actor): OrderReturn
    {
        $return = DB::transaction(function () use ($find, $data, $actor) {
            $order = $find() ?? throw new ApiException('NOT_FOUND', __('Order not found.'), 404);

            [$deliveredAt, $delivered] = $this->eligibility->delivered($order->id);
            if ($deliveredAt === null) {
                throw new ApiException('ORDER_NOT_DELIVERED', __('Only a delivered order can be returned.'), 422, ['status' => $order->status->value]);
            }
            $until = $this->eligibility->until($deliveredAt);
            if (now()->greaterThan($until)) {
                throw new ApiException('RETURN_WINDOW_CLOSED', __('The return window for this order has closed.'), 422, [
                    'return_eligible_until' => $until->toIso8601String(),
                ]);
            }

            $held = $this->eligibility->held($order->id);
            $exceeded = [];
            $lines = [];
            foreach ($data['items'] as $i => $line) {
                $item = $order->item((int) $line['order_item_id']);
                if ($item === null) {
                    throw new ApiException('VALIDATION_FAILED', __('This item is not part of the order.'), 422, [
                        "items.{$i}.order_item_id" => [__('This item is not part of the order.')],
                    ]);
                }
                $returnable = max(0, ($delivered[$item->id] ?? 0) - ($held[$item->id] ?? 0));
                if ($line['quantity'] > $returnable) {
                    $exceeded[] = ['order_item_id' => $item->id, 'requested' => $line['quantity'], 'returnable' => $returnable];
                }
                $lines[] = [$item, $line];
            }
            if ($exceeded !== []) {
                throw new ApiException('RETURN_QUANTITY_EXCEEDED', __('You asked to return more than can still be returned.'), 422, ['items' => $exceeded]);
            }

            $itemsTotal = Money::zero();
            $rows = [];
            foreach ($lines as [$item, $line]) {
                $amount = RefundCalculator::forUnits($item, $order->taxInclusive, $item->returnedQuantity, $line['quantity']);
                $itemsTotal = $itemsTotal->plus($amount);
                $rows[] = [
                    'order_item_id' => $item->id, 'variant_id' => $item->variantId, 'sku' => $item->sku,
                    'name_en' => $item->nameEn, 'name_bn' => $item->nameBn,
                    'variant_label_en' => $item->variantLabelEn, 'variant_label_bn' => $item->variantLabelBn,
                    'quantity' => $line['quantity'], 'reason_code' => $line['reason_code'], 'note' => $line['note'] ?? null,
                    'refund_amount' => $amount,
                ];
            }
            $covered = $held;
            foreach ($lines as [$item, $line]) {
                $covered[$item->id] = ($covered[$item->id] ?? 0) + $line['quantity'];
            }
            $delivery = DeliveryRefund::for($order, $covered, array_column($rows, 'reason_code'), DeliveryRefund::alreadyRefunded($order->id));

            $return = $this->insert($order, $data, $itemsTotal, $delivery);
            foreach ($rows as $row) {
                ReturnItem::query()->create(['return_id' => $return->id, ...$row]);
            }
            foreach ($data['images'] ?? [] as $path) {
                ReturnImage::query()->create(['return_id' => $return->id, 'path' => $path]);
            }
            if (($data['images'] ?? []) !== []) {
                Media::attach($data['images']);
            }

            $this->history->record($order->id, OrderHistory::MACHINE_RETURN, null, ReturnStatus::Requested->value, $actor, $return->return_number);
            Audit::record('return.requested', $return, null, [
                'order_id' => $order->id, 'items' => array_map(fn ($r) => ['order_item_id' => $r['order_item_id'], 'quantity' => $r['quantity'], 'reason' => $r['reason_code']], $rows),
                'refund_total' => $return->refund_total->poisha,
            ]);

            ReturnRequested::dispatch($return->id, $return->public_id, $return->return_number, $order->id, $order->customerId, $order->customerPhone, $return->refund_total->poisha);

            return $return;
        }, 3);

        return $return;
    }

    private function insert(ReturnableOrder $order, array $data, Money $itemsTotal, Money $delivery): OrderReturn
    {
        for ($attempt = 1; ; $attempt++) {
            try {
                return DB::transaction(fn () => OrderReturn::query()->create([
                    'return_number' => ReturnNumber::generate(),
                    'order_id' => $order->id,
                    'order_public_id' => $order->publicId,
                    'order_number' => $order->orderNumber,
                    'customer_id' => $order->customerId,
                    'customer_phone' => $order->customerPhone,
                    'status' => ReturnStatus::Requested,
                    'refund_method' => $data['refund_method'],
                    'refund_account_number' => $data['refund_account_number'],
                    'refund_account_name' => $data['refund_account_name'] ?? null,
                    'refund_bank_name' => $data['refund_bank_name'] ?? null,
                    'items_refund_total' => $itemsTotal,
                    'delivery_refund' => $delivery,
                    'refund_total' => $itemsTotal->plus($delivery),
                ]));
            } catch (UniqueConstraintViolationException $e) {
                if ($attempt >= self::NUMBER_ATTEMPTS || ! str_contains($e->getMessage(), 'return_number')) {
                    throw $e;
                }
            }
        }
    }
}
