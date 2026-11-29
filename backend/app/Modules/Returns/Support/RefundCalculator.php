<?php

namespace App\Modules\Returns\Support;

use App\Modules\Orders\Contracts\ReturnableItem;
use App\Platform\Money\Money;

/**
 * RET-03: what a returned unit is worth, from the order item snapshot only. Pure, integer poisha.
 *
 *   paid for the line  P = line_total - discount_amount + (VAT-inclusive ? 0 : tax_amount)
 *   units a .. a+q     refund = floor(P x (a + q) / Q) - floor(P x a / Q)
 *
 * where Q is the line quantity and `a` the units of the line already received back before this return. The
 * cumulative floor makes the refunds of every unit of a line add up to exactly P, however the units are split
 * over returns, and never to more. Per unit that is unit price - the unit's share of the discount (+ its VAT when
 * the VAT was added on top). The delivery charge is not part of it (see ReceiveReturn).
 */
final class RefundCalculator
{
    public static function linePaid(ReturnableItem $item, bool $taxInclusive): Money
    {
        $paid = $item->lineTotal->minus($item->discountAmount);

        return $taxInclusive ? $paid : $paid->plus($item->taxAmount);
    }

    public static function forUnits(ReturnableItem $item, bool $taxInclusive, int $alreadyReturned, int $units): Money
    {
        if ($units <= 0 || $item->quantity <= 0) {
            return Money::zero();
        }
        $paid = self::linePaid($item, $taxInclusive)->poisha;
        $upTo = fn (int $n) => intdiv($paid * min($n, $item->quantity), $item->quantity);

        return Money::fromPoisha($upTo($alreadyReturned + $units) - $upTo($alreadyReturned));
    }
}
