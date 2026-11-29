<?php

namespace App\Modules\Checkout\Actions;

use App\Modules\Cart\Contracts\CartReader;
use App\Modules\Checkout\Http\Resources\QuoteResource;
use App\Modules\Checkout\Support\Quote;
use App\Modules\Checkout\Support\QuoteLine;
use App\Modules\Inventory\Contracts\StockLedger;
use App\Modules\Orders\Contracts\Actor;
use App\Modules\Orders\Contracts\NewOrder;
use App\Modules\Orders\Contracts\NewOrderAddress;
use App\Modules\Orders\Contracts\NewOrderItem;
use App\Modules\Orders\Contracts\OrderStatus;
use App\Modules\Orders\Contracts\OrderWriter;
use App\Modules\Orders\Contracts\PhoneBlocklist;
use App\Modules\Orders\Contracts\PlacedOrder;
use App\Modules\Payments\Contracts\OrderPayments;
use App\Modules\Payments\Contracts\PaymentIntent;
use App\Modules\Payments\Contracts\StartedPayment;
use App\Modules\Promotions\Contracts\CouponRedemptions;
use App\Modules\Promotions\Contracts\NewRedemption;
use App\Platform\Http\ApiException;
use App\Platform\Idempotency\EnsureIdempotency;
use App\Platform\Money\Money;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

/**
 * CHK-04, POST /checkout/place-order: exactly APP_FLOW §8, in one transaction (ADR-014).
 *
 *   BEGIN
 *     lock and reprice the cart from Catalog (Cart contract)      -> CART_EMPTY
 *     coupon through Promotions                                    -> COUPON_*
 *     delivery area and charge through Geo                         -> LOCATION_NOT_SERVICEABLE
 *     COD allowed?                                                 -> COD_NOT_AVAILABLE
 *     (before the transaction: COD phone on the blocklist?         -> PHONE_BLOCKED)
 *     quote total == expected_total ?                              -> CHECKOUT_TOTAL_CHANGED (errors.quote = new quote)
 *     reserve every line, ascending variant id (Inventory)         -> OUT_OF_STOCK rolls everything back
 *     order + vendor order + items + address + history (Orders)
 *     coupon use: conditional used_count + 1, per-phone limit,
 *     redemption row (Promotions; PRM-03)                          -> COUPON_* rolls everything back
 *     payment row + history (Payments)
 *     clear the cart (Cart contract)
 *   COMMIT, then OrderPlaced and the item image copies (after-commit)
 *
 * The whole unit runs in DB::transaction(..., 3): a deadlock or lock-wait inside the ledger rolls the entire
 * transaction back in MySQL, so the entire unit is retried (the ledger only retries what it owns).
 * The `idempotent` route middleware makes a retried request with the same Idempotency-Key replay the first
 * response instead of placing a second order; the key's fingerprint is also stored on the order (unique), so a
 * retry after a failure that came once the order had committed (the middleware frees its key on a 5xx) finds the
 * order instead of placing another.
 */
class PlaceOrder
{
    private const ATTEMPTS = 3;

    public function __construct(
        private CartReader $carts,
        private BuildQuote $quotes,
        private StockLedger $stock,
        private OrderWriter $orders,
        private OrderPayments $payments,
        private CouponRedemptions $coupons,
        private PhoneBlocklist $blocklist,
    ) {}

    /**
     * @param  array<string, mixed>  $data  PlaceOrderRequest::payload(): phones normalised, `expected_total` in poisha,
     *                                      `address.recipient_name` / `address.phone` defaulted from the customer
     * @return array{order: PlacedOrder, payment: StartedPayment}
     */
    public function handle(Request $request, array $data, ?int $customerId): array
    {
        // A retry of a request whose order already committed (the response was lost, or something threw after the
        // commit and the middleware freed its key on the 5xx) gets that order back instead of a second one.
        $fingerprint = EnsureIdempotency::fingerprint($request);
        if ($fingerprint !== null && ($existing = $this->orders->findByIdempotencyKey($fingerprint)) !== null) {
            return ['order' => $existing, 'payment' => $this->payments->forOrders([$existing->id])[$existing->id]];
        }

        $method = $this->payments->method($data['payment_method']);
        if ($method === null || ! $method->enabled) {
            throw new ApiException('PAYMENT_METHOD_UNAVAILABLE', __('This payment method is not available.'), 422, ['payment_method' => $data['payment_method']]);
        }

        // ORD-07: a blocklisted phone (the customer's, or the delivery contact's) cannot order cash on delivery.
        if ($method->code === 'cod' && $this->blocklist->blocksAny($data['customer']['phone'], (string) ($data['address']['phone'] ?? ''))) {
            throw new ApiException('PHONE_BLOCKED', __('We cannot accept cash on delivery orders from this phone number. Please contact support or pay online.'), 403);
        }

        $orderPublicId = (string) Str::ulid();
        $paymentPublicId = (string) Str::ulid();
        $actor = Actor::customer($customerId);

        return DB::transaction(function () use ($request, $data, $customerId, $method, $orderPublicId, $paymentPublicId, $actor, $fingerprint) {
            $cart = $this->carts->forCheckout($request);
            $quote = $this->quotes->handle($cart, $data['address']['upazila_id'], $method->code, $customerId, $data['customer']['phone']);

            if (! $quote->couponValid) {
                throw new ApiException($quote->couponErrorCode ?? 'COUPON_INVALID', $quote->couponMessage ?? __('This coupon cannot be used.'), 422, $quote->couponDetails ?: null);
            }

            if ($method->code === 'cod' && ! $quote->codAvailable()) {
                throw new ApiException('COD_NOT_AVAILABLE', __('Cash on delivery is not available for this order.'), 422, [
                    'reasons' => $quote->codUnavailableReasons,
                    'cod_limit' => $quote->codLimit,
                    'cod_min_order' => $quote->codMinOrder ?? Money::zero(),
                ]);
            }

            if ($quote->grandTotal->poisha !== $data['expected_total']) {
                throw new ApiException('CHECKOUT_TOTAL_CHANGED', __('The total has changed. Please review your order.'), 409, [
                    'expected_total' => Money::fromPoisha($data['expected_total']),
                    'quote' => QuoteResource::make($quote)->resolve(),
                ]);
            }

            $reservationLines = [];
            foreach ($quote->lines as $line) {
                $reservationLines[$line->variant->variantId] = ($reservationLines[$line->variant->variantId] ?? 0) + $line->quantity;
            }
            $expiresAt = $method->online ? now()->addMinutes((int) config('payments.online_reservation_minutes')) : null;
            $this->stock->reserve($reservationLines, 'order', $orderPublicId, $expiresAt);

            $order = $this->orders->create($this->newOrder($data, $quote, $customerId, $orderPublicId, $method->online, $actor, $fingerprint));

            if ($quote->couponCode !== null) {
                // Losing the race for the last use throws COUPON_USAGE_LIMIT here: the order, the reservation and the
                // increment all roll back together.
                $this->coupons->redeem(new NewRedemption(
                    couponCode: $quote->couponCode,
                    orderId: $order->id,
                    customerId: $customerId,
                    phone: $data['customer']['phone'],
                    discountAmount: $quote->discountTotal,
                    deliveryDiscount: $quote->freeDeliveryReason === Quote::FREE_DELIVERY_COUPON ? $quote->area->baseFee : Money::zero(),
                ));
            }

            $payment = $this->payments->start(new PaymentIntent(
                paymentPublicId: $paymentPublicId,
                orderId: $order->id,
                orderPublicId: $order->publicId,
                orderNumber: $order->orderNumber,
                method: $method->code,
                amount: $quote->grandTotal,
                customerPhone: $data['customer']['phone'],
                actor: $actor,
            ));

            $this->carts->clearForRequest($request);

            return ['order' => $order, 'payment' => $payment];
        }, self::ATTEMPTS);
    }

    private function newOrder(array $data, Quote $quote, ?int $customerId, string $publicId, bool $online, Actor $actor, ?string $fingerprint): NewOrder
    {
        $area = $quote->area;
        $address = $data['address'];

        return new NewOrder(
            publicId: $publicId,
            customerId: $customerId,
            customerName: $data['customer']['name'],
            customerPhone: $data['customer']['phone'],
            customerEmail: $data['customer']['email'] ?? null,
            status: $online ? OrderStatus::PendingPayment : OrderStatus::PendingConfirmation,
            paymentMethod: $quote->paymentMethod,
            subtotal: $quote->subtotal,
            discountTotal: $quote->discountTotal,
            deliveryCharge: $quote->deliveryCharge,
            taxTotal: $quote->taxTotal,
            grandTotal: $quote->grandTotal,
            taxInclusive: $quote->taxInclusive,
            vatRateBp: $quote->vatRateBp,
            couponCode: $quote->couponCode,
            deliveryZoneCode: $area->zoneCode,
            channel: $data['channel'],
            customerNote: $data['note'] ?? null,
            address: new NewOrderAddress(
                recipientName: $address['recipient_name'],
                phone: $address['phone'],
                divisionId: $area->divisionId,
                divisionNameEn: $area->divisionNameEn,
                divisionNameBn: $area->divisionNameBn,
                districtId: $area->districtId,
                districtNameEn: $area->districtNameEn,
                districtNameBn: $area->districtNameBn,
                upazilaId: $area->upazilaId,
                upazilaNameEn: $area->upazilaNameEn,
                upazilaNameBn: $area->upazilaNameBn,
                addressLine: $address['address_line'],
                landmark: $address['landmark'] ?? null,
            ),
            items: array_map(fn (QuoteLine $l) => new NewOrderItem(
                productId: $l->variant->productId,
                variantId: $l->variant->variantId,
                vendorId: $l->variant->vendorId,
                sku: $l->variant->sku,
                nameEn: $l->variant->nameEn,
                nameBn: $l->variant->nameBn,
                variantLabelEn: $l->variant->variantLabelEn,
                variantLabelBn: $l->variant->variantLabelBn,
                sourceImagePath: $l->variant->imagePath,
                quantity: $l->quantity,
                unitPrice: $l->unitPrice,
                purchaseCost: $l->variant->purchaseCost,
                discountAmount: $l->discountAmount,
                taxAmount: $l->taxAmount,
                lineTotal: $l->lineTotal,
            ), $quote->lines),
            actor: $actor,
            idempotencyKeyHash: $fingerprint,
        );
    }
}
