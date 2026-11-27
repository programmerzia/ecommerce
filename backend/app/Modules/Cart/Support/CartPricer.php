<?php

namespace App\Modules\Cart\Support;

use App\Modules\Cart\Contracts\PricedCart;
use App\Modules\Cart\Contracts\PricedCartLine;
use App\Modules\Cart\Models\Cart;
use App\Modules\Cart\Models\CartItem;
use App\Modules\Catalog\Contracts\ProductCatalog;
use App\Modules\Inventory\Contracts\StockLedger;
use App\Modules\Promotions\Contracts\DiscountCalculator;
use App\Modules\Promotions\Contracts\DiscountDraft;
use App\Platform\Money\Money;

/**
 * Prices a cart from live data. Queries (fixed, however many lines): the lines, 4 for Catalog's snapshots,
 * 1 for stock, 1 delete only when some line stopped being sellable. Nothing else is written, so reading a
 * cart changes nothing except removing lines that can no longer be bought.
 */
class CartPricer
{
    public function __construct(
        private ProductCatalog $catalog,
        private StockLedger $stock,
        private DiscountCalculator $discounts,
    ) {}

    public function price(?Cart $cart): PricedCart
    {
        if ($cart === null) {
            return PricedCart::empty();
        }

        $items = CartItem::query()->where('cart_id', $cart->id)->orderBy('id')
            ->get(['id', 'cart_id', 'variant_id', 'quantity', 'unit_price_at_add']);
        $snapshots = $this->catalog->variantsForSale($items->pluck('variant_id')->all());

        $sellable = $items->filter(fn (CartItem $i) => ($snapshots[$i->variant_id] ?? null)?->sellable === true);
        $gone = $items->diff($sellable);
        $notices = $gone->map(fn (CartItem $i) => [
            'code' => 'ITEM_REMOVED',
            'variant_id' => $i->variant_id,
            'name_en' => ($snapshots[$i->variant_id] ?? null)?->nameEn,
            'name_bn' => ($snapshots[$i->variant_id] ?? null)?->nameBn,
            'reason' => ($snapshots[$i->variant_id] ?? null)?->notSellableReason?->value ?? 'variant_removed',
        ])->values()->all();

        if ($gone->isNotEmpty()) {
            CartItem::query()->where('cart_id', $cart->id)->whereIn('id', $gone->pluck('id'))->delete();
        }

        $available = $sellable->isEmpty() ? [] : $this->stock->available($sellable->pluck('variant_id')->all());
        $maxLine = (int) config('cart.max_quantity_per_line');

        $lines = [];
        $subtotal = Money::zero();
        $itemCount = 0;
        foreach ($sellable as $item) {
            $variant = $snapshots[$item->variant_id];
            $stock = $available[$item->variant_id] ?? 0;
            $quantity = min($item->quantity, $stock, $maxLine);
            $priceChanged = ! $variant->unitPrice->equals($item->unit_price_at_add);
            $lineTotal = $variant->unitPrice->times($quantity);

            $lines[] = new PricedCartLine(
                itemId: $item->id,
                variant: $variant,
                quantity: $quantity,
                requestedQuantity: $item->quantity,
                maxQuantity: min($stock, $maxLine),
                unitPrice: $variant->unitPrice,
                lineTotal: $lineTotal,
                previousUnitPrice: $priceChanged ? $item->unit_price_at_add : null,
                priceChanged: $priceChanged,
                quantityAdjusted: $quantity < $item->quantity,
                inStock: $stock > 0,
            );
            $subtotal = $subtotal->plus($lineTotal);
            $itemCount += $quantity;
        }

        $discount = Money::zero();
        $couponValid = true;
        $couponMessage = null;
        $couponErrorCode = null;
        $couponDetails = [];
        $couponFreeDelivery = false;
        if ($cart->coupon_code !== null) {
            $result = $this->discounts->apply(new DiscountDraft(
                couponCode: $cart->coupon_code,
                lines: array_map(fn (PricedCartLine $l) => [
                    'variant_id' => $l->variant->variantId, 'product_id' => $l->variant->productId,
                    'quantity' => $l->quantity, 'unit_price' => $l->unitPrice,
                ], array_values(array_filter($lines, fn (PricedCartLine $l) => $l->quantity > 0))),
                subtotal: $subtotal,
                customerId: $cart->customer_id,
            ));
            $couponValid = $result->valid;
            $couponMessage = $result->message;
            $couponErrorCode = $result->errorCode;
            $couponDetails = $result->details;
            $couponFreeDelivery = $result->valid && $result->freeDelivery;
            $discount = $result->valid ? $result->discount->min($subtotal) : Money::zero();
        }

        return new PricedCart(
            lines: $lines,
            subtotal: $subtotal,
            discount: $discount,
            total: $subtotal->minus($discount),
            itemCount: $itemCount,
            couponCode: $cart->coupon_code,
            couponValid: $couponValid,
            couponMessage: $couponMessage,
            couponErrorCode: $couponErrorCode,
            notices: $notices,
            couponDetails: $couponDetails,
            couponFreeDelivery: $couponFreeDelivery,
        );
    }
}
