import test from "node:test";
import assert from "node:assert/strict";

// Dynamic import of transpiled or direct test of dataset logic
import { MOCK_COUPONS } from "../src/data/mock-coupons.ts";
import { MOCK_COURIERS } from "../src/data/mock-couriers.ts";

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
