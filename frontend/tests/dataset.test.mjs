import test from "node:test";
import assert from "node:assert/strict";

// Dynamic import of transpiled or direct test of dataset logic
import { BANGLADESH_DIVISIONS, BANGLADESH_DISTRICTS, calculateDeliveryFee } from "../src/data/bangladesh-locations.ts";
import { MOCK_PRODUCTS, MOCK_COUPONS } from "../src/data/mock-products.ts";
import { MOCK_COURIERS } from "../src/data/mock-couriers.ts";

test("Bangladesh geographic divisions should contain 8 divisions", () => {
  assert.equal(BANGLADESH_DIVISIONS.length, 8);
  const names = BANGLADESH_DIVISIONS.map((d) => d.nameEn);
  assert.ok(names.includes("Dhaka"));
  assert.ok(names.includes("Chattogram"));
  assert.ok(names.includes("Sylhet"));
});

test("Delivery fee calculation handles inside vs outside Dhaka", () => {
  assert.equal(calculateDeliveryFee("dhaka-city"), 60);
  assert.equal(calculateDeliveryFee("chattogram-dist"), 120);
  assert.equal(calculateDeliveryFee("bogura"), 120);
});

test("Mock products have valid pricing, SKUs, and stock", () => {
  assert.ok(MOCK_PRODUCTS.length >= 8);
  for (const prod of MOCK_PRODUCTS) {
    assert.ok(prod.regularPrice >= prod.sellingPrice, `Product ${prod.slug} regularPrice should be >= sellingPrice`);
    assert.ok(prod.variants.length > 0, `Product ${prod.slug} must have at least one variant`);
    for (const v of prod.variants) {
      assert.ok(v.sku.length > 0, `Variant ${v.id} must have a non-empty SKU`);
      assert.ok(v.stock >= 0, `Variant ${v.id} stock must be non-negative`);
    }
  }
});

test("Coupons contain expected discount values", () => {
  assert.ok(MOCK_COUPONS.length >= 3);
  const welcome = MOCK_COUPONS.find((c) => c.code === "WELCOME200");
  assert.ok(welcome);
  assert.equal(welcome.value, 200);
});

test("Mock couriers contain Steadfast and Pathao", () => {
  const codes = MOCK_COURIERS.map((c) => c.code);
  assert.ok(codes.includes("steadfast"));
  assert.ok(codes.includes("pathao"));
});
