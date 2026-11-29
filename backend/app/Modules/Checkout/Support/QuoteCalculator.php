<?php

namespace App\Modules\Checkout\Support;

use App\Platform\Money\Money;
use InvalidArgumentException;

/**
 * CHK-01: the one place a checkout total is computed. Pure: no database, no settings lookup, no clock;
 * BuildQuote gathers the inputs. Integer poisha throughout.
 *
 *   subtotal  = sum(unit price x quantity)
 *   discount  = coupon discount, at most the subtotal of the eligible lines (every line, or the lines of a scoped
 *               coupon), spread over those lines in proportion to their totals (largest remainder, so the shares
 *               add up to the discount exactly); a line outside the coupon's scope gets 0
 *   delivery  = 0 when the coupon gives free delivery or subtotal >= free_delivery_threshold, else the zone fee
 *   taxable   = per line: line total - line discount
 *   tax       = exclusive (vat_inclusive off): taxable x rate / 10000, rounded half up to the poisha, added on top
 *               inclusive (vat_inclusive on):  taxable x rate / (10000 + rate), rounded half up, already in the price
 *   grand     = subtotal - discount + delivery + (inclusive ? 0 : tax)
 *   COD       = unavailable when the zone has no COD, a product does not allow it, grand > cod_limit,
 *               or grand < cod_min_order (when that is above zero)
 */
final class QuoteCalculator
{
    public function calculate(QuoteInput $in): Quote
    {
        if ($in->lines === []) {
            throw new InvalidArgumentException('A quote needs at least one line.');
        }

        $totals = [];
        $subtotal = Money::zero();
        $itemCount = 0;
        foreach ($in->lines as $line) {
            if ($line->quantity < 1) {
                throw new InvalidArgumentException('Quote lines need a positive quantity.');
            }
            $total = $line->variant->unitPrice->times($line->quantity);
            $totals[] = $total;
            $subtotal = $subtotal->plus($total);
            $itemCount += $line->quantity;
        }

        $eligible = $in->couponEligibleVariantIds;
        $weights = [];
        foreach ($in->lines as $i => $line) {
            $weights[$i] = $eligible === null || in_array($line->variant->variantId, $eligible, true) ? $totals[$i]->poisha : 0;
        }
        $discount = $in->couponDiscount->isNegative() ? Money::zero() : $in->couponDiscount->min(Money::fromPoisha(array_sum($weights)));
        $shares = $this->allocate($discount->poisha, $weights);

        $lines = [];
        $tax = Money::zero();
        foreach ($in->lines as $i => $line) {
            $lineDiscount = Money::fromPoisha($shares[$i]);
            $lineTax = $this->lineTax($totals[$i]->minus($lineDiscount), $in->vatRateBp, $in->vatInclusive);
            $tax = $tax->plus($lineTax);
            $lines[] = new QuoteLine($line->variant, $line->quantity, $line->variant->unitPrice, $totals[$i], $lineDiscount, $lineTax);
        }

        $freeReason = match (true) {
            $in->couponFreeDelivery => Quote::FREE_DELIVERY_COUPON,
            $subtotal->greaterThanOrEqual($in->freeDeliveryThreshold) => Quote::FREE_DELIVERY_THRESHOLD,
            default => null,
        };
        $delivery = $freeReason === null ? $in->area->baseFee : Money::zero();

        $grand = $subtotal->minus($discount)->plus($delivery);
        if (! $in->vatInclusive) {
            $grand = $grand->plus($tax);
        }

        $cod = [];
        if (! $in->area->codAvailable) {
            $cod[] = Quote::COD_ZONE;
        }
        foreach ($in->lines as $line) {
            if (! $line->variant->codAllowed) {
                $cod[] = Quote::COD_PRODUCT;
                break;
            }
        }
        if ($grand->greaterThan($in->codLimit)) {
            $cod[] = Quote::COD_ORDER_VALUE;
        }
        if ($in->codMinOrder !== null && ! $in->codMinOrder->isZero() && $in->codMinOrder->greaterThan($grand)) {
            $cod[] = Quote::COD_MIN_ORDER;
        }

        return new Quote(
            lines: $lines,
            subtotal: $subtotal,
            discountTotal: $discount,
            deliveryCharge: $delivery,
            taxTotal: $tax,
            grandTotal: $grand,
            area: $in->area,
            paymentMethod: $in->paymentMethod,
            freeDeliveryReason: $freeReason,
            freeDeliveryThreshold: $in->freeDeliveryThreshold,
            codLimit: $in->codLimit,
            codUnavailableReasons: $cod,
            itemCount: $itemCount,
            taxInclusive: $in->vatInclusive,
            vatRateBp: $in->vatRateBp,
            codMinOrder: $in->codMinOrder,
        );
    }

    /**
     * The VAT of one line. Exclusive: taxable x rate / 10000. Inclusive: the VAT contained in a VAT-inclusive
     * amount, taxable x rate / (10000 + rate). Both rounded half up to the poisha, in exact integer maths.
     */
    public function lineTax(Money $taxable, int $rateBp, bool $inclusive): Money
    {
        if ($rateBp <= 0 || $taxable->poisha <= 0) {
            return Money::zero();
        }
        if (! $inclusive) {
            return $taxable->percentage($rateBp);
        }

        $numerator = bcmul((string) $taxable->poisha, (string) $rateBp, 0);
        $denominator = (string) (10000 + $rateBp);
        $quotient = (int) bcdiv($numerator, $denominator, 0);
        $remainder = (int) bcmod($numerator, $denominator, 0);

        return Money::fromPoisha(2 * $remainder >= 10000 + $rateBp ? $quotient + 1 : $quotient);
    }

    /**
     * Splits `$amount` over `$weights` in proportion, in whole poisha, shares summing to `$amount` exactly.
     * Largest remainder; ties go to the earlier line.
     *
     * @param  list<int>  $weights
     * @return list<int>
     */
    public function allocate(int $amount, array $weights): array
    {
        $sum = array_sum($weights);
        if ($amount === 0 || $sum === 0) {
            return array_fill(0, count($weights), 0);
        }

        $shares = [];
        $remainders = [];
        foreach ($weights as $i => $w) {
            // amount x weight can exceed 64 bits for very large baskets: exact integer maths in bcmath.
            $product = bcmul((string) $amount, (string) $w, 0);
            $shares[$i] = (int) bcdiv($product, (string) $sum, 0);
            $remainders[$i] = (int) bcmod($product, (string) $sum, 0);
        }

        $left = $amount - array_sum($shares);
        $order = array_keys($remainders);
        usort($order, fn ($a, $b) => $remainders[$b] <=> $remainders[$a] ?: $a <=> $b);
        foreach (array_slice($order, 0, $left) as $i) {
            $shares[$i]++;
        }

        return $shares;
    }
}
