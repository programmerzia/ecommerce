import test from "node:test";
import assert from "node:assert/strict";

import { calculateCartTotals, clampCartQuantity } from "../src/lib/cart-calculations.ts";

test("calculateCartTotals computes subtotal correctly", () => {
  const items = [
    { price: 1000, quantity: 2 },
    { price: 500, quantity: 1 },
  ];
  const { subtotal, grandTotal } = calculateCartTotals(items, null, 60);
  assert.equal(subtotal, 2500);
  assert.equal(grandTotal, 2560);
});

test("calculateCartTotals handles fixed discount coupon", () => {
  const items = [{ price: 2000, quantity: 1 }];
  const coupon = { code: "WELCOME200", type: "fixed", value: 200, minSpend: 1500 };
  const { discount, grandTotal } = calculateCartTotals(items, coupon, 60);
  assert.equal(discount, 200);
  assert.equal(grandTotal, 1860);
});

test("calculateCartTotals handles percentage discount with maxDiscount cap", () => {
  const items = [{ price: 10000, quantity: 1 }];
  // 10% of 10000 is 1000, but capped at 500
  const coupon = { code: "EID10", type: "percentage", value: 10, minSpend: 3000, maxDiscount: 500 };
  const { discount, grandTotal } = calculateCartTotals(items, coupon, 120);
  assert.equal(discount, 500);
  assert.equal(grandTotal, 9620);
});

test("calculateCartTotals handles free shipping coupon", () => {
  const items = [{ price: 3000, quantity: 1 }];
  const coupon = { code: "FREESHIP", type: "free_shipping", value: 0, minSpend: 2500 };
  const { deliveryCharge, grandTotal } = calculateCartTotals(items, coupon, 120);
  assert.equal(deliveryCharge, 0);
  assert.equal(grandTotal, 3000);
});

test("clampCartQuantity limits within [1, maxStock]", () => {
  assert.equal(clampCartQuantity(0, 5), 1);
  assert.equal(clampCartQuantity(3, 5), 3);
  assert.equal(clampCartQuantity(10, 5), 5);
  assert.equal(clampCartQuantity(-2, 5), 1);
});
