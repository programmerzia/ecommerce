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
 *   tax       = per line: (line total - line discount) x vat_rate_bp, rounded half up to the poisha
 *   grand     = subtotal - discount + delivery + tax
 *   COD       = unavailable when the zone has no COD, a product does not allow it, or grand > cod_limit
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
            $lineTax = $totals[$i]->minus($lineDiscount)->percentage($in->vatRateBp);
            $tax = $tax->plus($lineTax);
            $lines[] = new QuoteLine($line->variant, $line->quantity, $line->variant->unitPrice, $totals[$i], $lineDiscount, $lineTax);
        }

        $freeReason = match (true) {
            $in->couponFreeDelivery => Quote::FREE_DELIVERY_COUPON,
            $subtotal->greaterThanOrEqual($in->freeDeliveryThreshold) => Quote::FREE_DELIVERY_THRESHOLD,
            default => null,
        };
        $delivery = $freeReason === null ? $in->area->baseFee : Money::zero();

        $grand = $subtotal->minus($discount)->plus($delivery)->plus($tax);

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
        );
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
