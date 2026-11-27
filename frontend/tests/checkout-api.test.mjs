import test from "node:test";
import assert from "node:assert/strict";

import { ApiError } from "../src/lib/api/client.ts";
import {
  createAttemptKeys,
  classifyCheckoutError,
  validationByField,
  reasonText,
  failureText,
  receiptStore,
} from "../src/lib/api/checkout.ts";

const money = (amount) => ({ amount, currency: "BDT" });
const body = (total = 106000, over = {}) => ({ payment_method: "cod", expected_total: money(total), address: { upazila_id: 1 }, ...over });

function counter() {
  let n = 0;
  return () => `key-${++n}`;
}

// ---- idempotency key --------------------------------------------------------------------------

test("a retry of the same request reuses the key", () => {
  const keys = createAttemptKeys(counter());
  const first = keys.keyFor(body());
  assert.equal(keys.keyFor(body()), first);
  assert.equal(keys.keyFor(body()), first);
});

test("a re-confirmed total is a new attempt with a new key", () => {
  const keys = createAttemptKeys(counter());
  const first = keys.keyFor(body(106000));
  const second = keys.keyFor(body(112000));
  assert.notEqual(second, first);
  assert.equal(keys.keyFor(body(112000)), second);
});

test("editing anything in the request starts a new attempt; reset forgets the key", () => {
  const keys = createAttemptKeys(counter());
  const first = keys.keyFor(body());
  assert.notEqual(keys.keyFor(body(106000, { note: "call me" })), first);
  const again = keys.keyFor(body());
  keys.reset();
  assert.notEqual(keys.keyFor(body()), again);
});

// ---- error mapping ----------------------------------------------------------------------------

const err = (code, status, errors) => new ApiError(code, "msg", status, errors);

test("CHECKOUT_TOTAL_CHANGED carries the new quote", () => {
  const quote = { grand_total: money(112000), lines: [] };
  const f = classifyCheckoutError(err("CHECKOUT_TOTAL_CHANGED", 409, { expected_total: money(106000), quote }));
  assert.equal(f.kind, "total_changed");
  assert.equal(f.quote.grand_total.amount, 112000);
  assert.equal(f.expected.amount, 106000);
});

test("CHECKOUT_TOTAL_CHANGED without a quote is not treated as a re-confirm", () => {
  assert.equal(classifyCheckoutError(err("CHECKOUT_TOTAL_CHANGED", 409, {})).kind, "other");
});

test("OUT_OF_STOCK lists the short variants", () => {
  const f = classifyCheckoutError(err("OUT_OF_STOCK", 409, { lines: [{ variant_id: 7, requested: 3, available: 1 }] }));
  assert.deepEqual(f, { kind: "out_of_stock", lines: [{ variant_id: 7, requested: 3, available: 1 }] });
});

test("business codes map to their own states", () => {
  assert.deepEqual(classifyCheckoutError(err("COD_NOT_AVAILABLE", 422, { reasons: ["order_value_above_limit"] })), { kind: "cod_not_available", reasons: ["order_value_above_limit"] });
  assert.equal(classifyCheckoutError(err("CART_EMPTY", 422)).kind, "cart_empty");
  assert.equal(classifyCheckoutError(err("LOCATION_NOT_SERVICEABLE", 422)).kind, "location_not_serviceable");
  assert.equal(classifyCheckoutError(err("PAYMENT_METHOD_UNAVAILABLE", 422)).kind, "payment_method_unavailable");
  assert.equal(classifyCheckoutError(err("RATE_LIMITED", 429)).kind, "rate_limited");
  assert.equal(classifyCheckoutError(err("NETWORK_ERROR", 0)).kind, "network");
  assert.equal(classifyCheckoutError(err("SERVER_ERROR", 500)).kind, "other");
  assert.equal(classifyCheckoutError(new Error("boom")).kind, "other");
});

test("validation errors map onto form fields", () => {
  const f = classifyCheckoutError(err("VALIDATION_FAILED", 422, { "customer.phone": ["Enter a valid number"], "address.address_line": ["Too short"], "address.phone": ["x"] }));
  assert.equal(f.kind, "validation");
  assert.deepEqual(validationByField(f.fields), { phone: "Enter a valid number", address: "Too short" });
});

// ---- text -------------------------------------------------------------------------------------

test("reason codes read as human sentences in both languages", () => {
  assert.equal(reasonText("method_disabled", "en"), "Not available yet");
  assert.match(reasonText("order_value_above_limit", "bn"), /ক্যাশ অন ডেলিভারি/);
  assert.equal(reasonText(null, "en"), "");
  assert.match(reasonText("something_new", "en"), /not available/);
  assert.match(failureText({ kind: "cod_not_available", reasons: ["zone_not_supported"] }, "en"), /not offered/);
  assert.match(failureText({ kind: "network" }, "en"), /not be placed twice/);
});

test("receipt store tolerates missing storage", () => {
  assert.equal(receiptStore.get("x"), null); // no window in node
});
