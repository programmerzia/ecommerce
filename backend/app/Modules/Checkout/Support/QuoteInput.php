<?php

namespace App\Modules\Checkout\Support;

use App\Modules\Geo\Contracts\DeliveryArea;
use App\Platform\Money\Money;

/** Everything the quote depends on, gathered by BuildQuote from Cart, Promotions, Geo and Settings. Plain data. */
final readonly class QuoteInput
{
    /** @param  list<QuoteLineInput>  $lines  quantity > 0 only */
    public function __construct(
        public array $lines,
        public DeliveryArea $area,
        public string $paymentMethod,
        /** The coupon's discount on the whole basket (clamped to the subtotal by the calculator). */
        public Money $couponDiscount,
        public bool $couponFreeDelivery,
        /** Setting `free_delivery_threshold`: subtotal at or above which delivery is free. */
        public Money $freeDeliveryThreshold,
        /** Setting `cod_limit`: largest grand total payable by COD. */
        public Money $codLimit,
        /** Setting `vat_rate_bp`: VAT in basis points, added on top of each line after its discount. */
        public int $vatRateBp,
        /** Variant ids the coupon discount belongs to (a scoped coupon); null = every line. */
        public ?array $couponEligibleVariantIds = null,
    ) {}
}
