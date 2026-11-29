<?php

namespace App\Modules\Checkout\Support;

use App\Modules\Geo\Contracts\DeliveryArea;
use App\Platform\Money\Money;

/**
 * The authoritative price of a basket delivered to an area with a payment method.
 * Invariants: subtotal = sum(lineTotal); discountTotal = sum(discountAmount) <= subtotal;
 * taxTotal = sum(taxAmount); grandTotal = subtotal - discountTotal + deliveryCharge + (taxInclusive ? 0 : taxTotal).
 */
final readonly class Quote
{
    public const FREE_DELIVERY_THRESHOLD = 'threshold';

    public const FREE_DELIVERY_COUPON = 'coupon';

    public const COD_ZONE = 'zone_not_supported';

    public const COD_PRODUCT = 'product_not_eligible';

    public const COD_ORDER_VALUE = 'order_value_above_limit';

    public const COD_MIN_ORDER = 'order_value_below_minimum';

    /**
     * @param  list<QuoteLine>  $lines
     * @param  list<string>  $codUnavailableReasons  empty = COD can be used; otherwise the COD_* reasons, in rule order
     */
    public function __construct(
        public array $lines,
        public Money $subtotal,
        public Money $discountTotal,
        public Money $deliveryCharge,
        public Money $taxTotal,
        public Money $grandTotal,
        public DeliveryArea $area,
        public string $paymentMethod,
        /** Null when delivery is charged; otherwise why it is free. */
        public ?string $freeDeliveryReason,
        public Money $freeDeliveryThreshold,
        public Money $codLimit,
        public array $codUnavailableReasons,
        public int $itemCount,
        // Coupon state, filled by BuildQuote (the calculator only sees the discount).
        public ?string $couponCode = null,
        public bool $couponValid = true,
        public ?string $couponErrorCode = null,
        public ?string $couponMessage = null,
        /** @var array<string, mixed> figures behind a rejected coupon (e.g. `min_order_amount`) */
        public array $couponDetails = [],
        /** True when the prices contain the VAT: taxTotal is the VAT included in the total, not added to it. */
        public bool $taxInclusive = false,
        public int $vatRateBp = 0,
        public ?Money $codMinOrder = null,
    ) {}

    public function codAvailable(): bool
    {
        return $this->codUnavailableReasons === [];
    }

    /** @param  array<string, mixed>  $details */
    public function withCoupon(?string $code, bool $valid, ?string $errorCode, ?string $message, array $details = []): self
    {
        return new self(
            $this->lines, $this->subtotal, $this->discountTotal, $this->deliveryCharge, $this->taxTotal, $this->grandTotal,
            $this->area, $this->paymentMethod, $this->freeDeliveryReason, $this->freeDeliveryThreshold, $this->codLimit,
            $this->codUnavailableReasons, $this->itemCount, $code, $valid, $errorCode, $message, $details,
            $this->taxInclusive, $this->vatRateBp, $this->codMinOrder,
        );
    }
}
