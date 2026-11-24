import { Coupon } from "@/types";

export interface ItemForCalculation {
  price: number;
  quantity: number;
}

export interface CartTotalsResult {
  subtotal: number;
  discount: number;
  deliveryCharge: number;
  grandTotal: number;
}

export function clampCartQuantity(requestedQty: number, maxStock: number): number {
  if (requestedQty < 1) return 1;
  if (maxStock <= 0) return 1;
  return Math.min(requestedQty, maxStock);
}

export function calculateCartTotals(
  items: ItemForCalculation[],
  coupon: Partial<Coupon> | null = null,
  baseDeliveryFee: number = 60
): CartTotalsResult {
  const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0);

  let discount = 0;
  let deliveryCharge = baseDeliveryFee;

  if (coupon && coupon.minSpend && subtotal >= coupon.minSpend) {
    if (coupon.type === "fixed") {
      discount = coupon.value || 0;
    } else if (coupon.type === "percentage") {
      const rawDiscount = (subtotal * (coupon.value || 0)) / 100;
      discount = coupon.maxDiscount ? Math.min(rawDiscount, coupon.maxDiscount) : rawDiscount;
    } else if (coupon.type === "free_shipping") {
      deliveryCharge = 0;
    }
  }

  // Cap discount so it cannot exceed subtotal
  discount = Math.min(discount, subtotal);

  const grandTotal = Math.max(0, subtotal - discount + deliveryCharge);

  return {
    subtotal,
    discount,
    deliveryCharge,
    grandTotal,
  };
}
