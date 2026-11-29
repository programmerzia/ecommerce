<?php

namespace App\Modules\Checkout\Actions;

use App\Modules\Cart\Contracts\PricedCart;
use App\Modules\Cart\Contracts\PricedCartLine;
use App\Modules\Checkout\Support\Quote;
use App\Modules\Checkout\Support\QuoteCalculator;
use App\Modules\Checkout\Support\QuoteInput;
use App\Modules\Checkout\Support\QuoteLineInput;
use App\Modules\Geo\Contracts\DeliveryZoneResolver;
use App\Modules\Promotions\Contracts\DiscountCalculator;
use App\Modules\Promotions\Contracts\DiscountDraft;
use App\Modules\Promotions\Contracts\DiscountResult;
use App\Platform\Http\ApiException;
use App\Platform\Money\Money;
use App\Platform\Settings\Settings;

/**
 * Gathers the inputs of a quote (the priced cart's buyable lines, the coupon through Promotions, the delivery
 * area through Geo, the business settings) and hands them to the pure QuoteCalculator. Used by calculate,
 * payment methods and place-order, so all three price a basket the same way.
 */
class BuildQuote
{
    public function __construct(
        private DeliveryZoneResolver $zones,
        private DiscountCalculator $discounts,
        private QuoteCalculator $calculator,
    ) {}

    /**
     * @throws ApiException CART_EMPTY (422), LOCATION_NOT_SERVICEABLE (422)
     */
    /**
     * @param  string|null  $phone  normalised phone of the person ordering when known (place-order; a signed-in
     *                              customer at calculate): the coupon's per-customer and first-order rules use it
     */
    public function handle(PricedCart $cart, int $upazilaId, string $paymentMethod, ?int $customerId, ?string $phone = null): Quote
    {
        $lines = $cart->buyableLines();
        if ($lines === []) {
            throw new ApiException('CART_EMPTY', __('Your cart has nothing that can be ordered.'), 422);
        }

        $area = $this->zones->areaForUpazila($upazilaId);

        $subtotal = array_reduce($lines, fn ($c, PricedCartLine $l) => $c->plus($l->lineTotal), Money::zero());
        $discount = $cart->couponCode === null ? DiscountResult::none() : $this->discounts->apply(new DiscountDraft(
            couponCode: $cart->couponCode,
            lines: array_map(fn (PricedCartLine $l) => [
                'variant_id' => $l->variant->variantId, 'product_id' => $l->variant->productId,
                'quantity' => $l->quantity, 'unit_price' => $l->unitPrice,
            ], $lines),
            subtotal: $subtotal,
            customerId: $customerId,
            phone: $phone,
        ));

        $quote = $this->calculator->calculate(new QuoteInput(
            lines: array_map(fn (PricedCartLine $l) => new QuoteLineInput($l->variant, $l->quantity), $lines),
            area: $area,
            paymentMethod: $paymentMethod,
            couponDiscount: $discount->valid ? $discount->discount : Money::zero(),
            couponFreeDelivery: $discount->valid && $discount->freeDelivery,
            freeDeliveryThreshold: Settings::get('free_delivery_threshold'),
            codLimit: Settings::get('cod_limit'),
            vatRateBp: Settings::get('vat_rate_bp'),
            couponEligibleVariantIds: $discount->valid ? $discount->eligibleVariantIds : null,
            vatInclusive: (bool) Settings::get('vat_inclusive'),
            codMinOrder: Settings::get('cod_min_order'),
        ));

        return $quote->withCoupon($cart->couponCode, $discount->valid, $discount->errorCode, $discount->message, $discount->details);
    }
}
