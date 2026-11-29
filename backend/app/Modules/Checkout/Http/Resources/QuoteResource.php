<?php

namespace App\Modules\Checkout\Http\Resources;

use App\Modules\Checkout\Support\Quote;
use App\Modules\Checkout\Support\QuoteLine;
use App\Platform\Media\Media;
use App\Platform\Money\Money;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @property Quote $resource */
class QuoteResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        $q = $this->resource;

        return [
            'payment_method' => $q->paymentMethod,
            'lines' => array_map(fn (QuoteLine $l) => [
                'variant_id' => $l->variant->variantId,
                'product_id' => $l->variant->productId,
                'product_slug' => $l->variant->productSlug,
                'sku' => $l->variant->sku,
                'name_en' => $l->variant->nameEn,
                'name_bn' => $l->variant->nameBn,
                'variant_label_en' => $l->variant->variantLabelEn,
                'variant_label_bn' => $l->variant->variantLabelBn,
                'image' => Media::url($l->variant->imagePath),
                'thumbnail_url' => Media::thumbnailUrl($l->variant->imagePath),
                'quantity' => $l->quantity,
                'unit_price' => $l->unitPrice,
                'line_total' => $l->lineTotal,
                'discount_amount' => $l->discountAmount,
                'tax_amount' => $l->taxAmount,
            ], $q->lines),
            'item_count' => $q->itemCount,
            'subtotal' => $q->subtotal,
            'discount_total' => $q->discountTotal,
            'delivery_charge' => $q->deliveryCharge,
            'tax_total' => $q->taxTotal,
            'tax_inclusive' => $q->taxInclusive,
            'vat_rate_bp' => $q->vatRateBp,
            'grand_total' => $q->grandTotal,
            'free_delivery' => [
                'applied' => $q->freeDeliveryReason !== null,
                'reason' => $q->freeDeliveryReason,
                'threshold' => $q->freeDeliveryThreshold,
            ],
            'delivery' => [
                'upazila_id' => $q->area->upazilaId,
                'zone' => ['code' => $q->area->zoneCode, 'name_en' => $q->area->zoneNameEn, 'name_bn' => $q->area->zoneNameBn],
                'base_fee' => $q->area->baseFee,
                'eta_days' => ['min' => $q->area->etaMinDays, 'max' => $q->area->etaMaxDays],
            ],
            'coupon' => $q->couponCode === null ? null : [
                'code' => $q->couponCode,
                'valid' => $q->couponValid,
                'error_code' => $q->couponErrorCode,
                'message' => $q->couponMessage,
                'discount' => $q->discountTotal,
                'free_delivery' => $q->couponValid && $q->freeDeliveryReason === Quote::FREE_DELIVERY_COUPON,
            ],
            'cod' => [
                'available' => $q->codAvailable(),
                'reasons' => $q->codUnavailableReasons,
                'limit' => $q->codLimit,
                'min_order' => $q->codMinOrder ?? Money::zero(),
            ],
        ];
    }
}
