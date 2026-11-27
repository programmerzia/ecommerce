<?php

namespace App\Modules\Cart\Http\Resources;

use App\Modules\Cart\Contracts\PricedCart;
use App\Modules\Cart\Contracts\PricedCartLine;
use App\Platform\Media\Media;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @property PricedCart $resource */
class CartResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        $cart = $this->resource;

        return [
            'items' => array_map(fn (PricedCartLine $line) => [
                'id' => $line->itemId,
                'variant_id' => $line->variant->variantId,
                'product_id' => $line->variant->productId,
                'product_slug' => $line->variant->productSlug,
                'sku' => $line->variant->sku,
                'name_en' => $line->variant->nameEn,
                'name_bn' => $line->variant->nameBn,
                'variant_label_en' => $line->variant->variantLabelEn,
                'variant_label_bn' => $line->variant->variantLabelBn,
                'image' => Media::url($line->variant->imagePath),
                'thumbnail_url' => Media::thumbnailUrl($line->variant->imagePath),
                'quantity' => $line->quantity,
                'requested_quantity' => $line->requestedQuantity,
                'max_quantity' => $line->maxQuantity,
                'in_stock' => $line->inStock,
                'unit_price' => $line->unitPrice,
                'previous_unit_price' => $line->previousUnitPrice,
                'line_total' => $line->lineTotal,
                'price_changed' => $line->priceChanged,
                'quantity_adjusted' => $line->quantityAdjusted,
            ], $cart->lines),
            'coupon' => $cart->couponCode === null ? null : [
                'code' => $cart->couponCode,
                'valid' => $cart->couponValid,
                'error_code' => $cart->couponErrorCode,
                'discount' => $cart->discount,
                'message' => $cart->couponMessage,
                'free_delivery' => $cart->couponFreeDelivery,
            ],
            'subtotal' => $cart->subtotal,
            'discount_total' => $cart->discount,
            'total' => $cart->total,
            'item_count' => $cart->itemCount,
            'notices' => $cart->notices,
        ];
    }
}
