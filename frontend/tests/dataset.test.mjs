import test from "node:test";
import assert from "node:assert/strict";

// Dynamic import of transpiled or direct test of dataset logic
import { MOCK_COURIERS } from "../src/data/mock-couriers.ts";

test("Mock couriers contain Steadfast and Pathao", () => {
  const codes = MOCK_COURIERS.map((c) => c.code);
  assert.ok(codes.includes("steadfast"));
  assert.ok(codes.includes("pathao"));
});
