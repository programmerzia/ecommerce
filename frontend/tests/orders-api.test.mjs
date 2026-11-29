import test from "node:test";
import assert from "node:assert/strict";

import { ApiError } from "../src/lib/api/client.ts";
import {
  normalizeOrderNumber,
  adminOrderQueryParams,
  orderStageIndex,
  statusTone,
  statusLabel,
  paymentStatusLabel,
  adminOrderActionsFor,
  applyOrderUpdate,
  humanizeStatus,
  localPhone,
  isPlausiblePhone,
  classifyOrderError,
  orderFailureText,
  ORDER_STAGE_COUNT,
} from "../src/lib/api/orders.ts";

const allow = (...perms) => (p) => perms.includes(p);

test("order numbers are tidied the way the API accepts them", () => {
  assert.equal(normalizeOrderNumber(" #ord-kpxae2nn "), "ORD-KPXAE2NN");
  assert.equal(normalizeOrderNumber("ORD-KPXAE2NN"), "ORD-KPXAE2NN");
});

test("admin query: empty and 'all' filters are dropped, page 1 is implicit", () => {
  const q = adminOrderQueryParams({ status: "all", zone: "inside_dhaka", paymentMethod: "cod", q: "  017  ", dateFrom: "2026-11-01", dateTo: "", page: 1 });
  assert.deepEqual(q, {
    status: undefined,
    payment_status: undefined,
    payment_method: "cod",
    zone: "inside_dhaka",
    needs_review: undefined,
    district_id: undefined,
    courier: undefined,
    has_shipment: undefined,
    coupon_code: undefined,
    min_total: undefined,
    max_total: undefined,
    date_from: "2026-11-01",
    date_to: undefined,
    q: "017",
    page: undefined,
    per_page: 20,
  });
  assert.equal(adminOrderQueryParams({ page: 3, perPage: 5 }).page, 3);
  assert.equal(adminOrderQueryParams({ page: 3, perPage: 5 }).per_page, 5);
});

test("stepper stage comes from the server's display_status", () => {
  const stage = Object.fromEntries(
    ["Pending Payment", "Pending Confirmation", "Confirmed", "Processing", "Ready to Ship", "Shipped", "Out for Delivery", "Delivered", "Returned"].map((l) => [l, orderStageIndex(l)]),
  );
  assert.deepEqual(stage, {
    "Pending Payment": 0,
    "Pending Confirmation": 0,
    Confirmed: 1,
    Processing: 2,
    "Ready to Ship": 2,
    Shipped: 3,
    "Out for Delivery": 3,
    Delivered: 4,
    Returned: 4,
  });
  assert.ok(orderStageIndex("Something New") < ORDER_STAGE_COUNT);
  assert.equal(orderStageIndex("Something New"), 0);
});

test("tone and Bangla label; unknown labels pass through", () => {
  assert.equal(statusTone("Cancelled"), "danger");
  assert.equal(statusTone("Delivered"), "success");
  assert.equal(statusTone("Pending Confirmation"), "warning");
  assert.equal(statusLabel("Cancelled", "en"), "Cancelled");
  assert.equal(statusLabel("Cancelled", "bn"), "বাতিল");
  assert.equal(statusLabel("Brand New", "bn"), "Brand New");
  assert.equal(paymentStatusLabel("paid", "en"), "Paid");
  assert.equal(paymentStatusLabel("weird", "en"), "weird");
});

test("admin buttons follow status and permission", () => {
  const manager = allow("orders.view", "orders.manage", "orders.cancel");
  assert.deepEqual(adminOrderActionsFor("pending_confirmation", manager), { confirm: true, process: false, cancel: true, addNote: true });
  assert.deepEqual(adminOrderActionsFor("confirmed", manager), { confirm: false, process: true, cancel: true, addNote: true });
  assert.deepEqual(adminOrderActionsFor("processing", manager), { confirm: false, process: false, cancel: true, addNote: true });
  // an unpaid online order cannot be confirmed by hand
  assert.equal(adminOrderActionsFor("pending_payment", manager).confirm, false);
  assert.equal(adminOrderActionsFor("pending_payment", manager).cancel, true);
  for (const done of ["cancelled", "completed"]) {
    assert.deepEqual(adminOrderActionsFor(done, manager), { confirm: false, process: false, cancel: false, addNote: true });
  }
  // a viewer sees none
  assert.deepEqual(adminOrderActionsFor("pending_confirmation", allow("orders.view")), { confirm: false, process: false, cancel: false, addNote: false });
  // cancel needs its own permission
  assert.equal(adminOrderActionsFor("confirmed", allow("orders.view", "orders.manage")).cancel, false);
});

test("a row follows the server's answer", () => {
  const row = { id: "x", status: "pending_confirmation", display_status: "Pending Confirmation", payment_status: "pending", order_number: "ORD-1" };
  const next = applyOrderUpdate(row, { status: "confirmed", display_status: "Confirmed", payment_status: "pending" });
  assert.equal(next.status, "confirmed");
  assert.equal(next.display_status, "Confirmed");
  assert.equal(next.order_number, "ORD-1");
  assert.equal(row.status, "pending_confirmation");
});

test("small formatting helpers", () => {
  assert.equal(humanizeStatus("pending_confirmation"), "Pending confirmation");
  assert.equal(humanizeStatus(null), "");
  assert.equal(localPhone("8801822334455"), "01822334455");
  assert.equal(localPhone("01822334455"), "01822334455");
  assert.ok(isPlausiblePhone("01822334455"));
  assert.ok(isPlausiblePhone("+8801822334455"));
  assert.ok(isPlausiblePhone("8801822334455"));
  assert.ok(isPlausiblePhone("018-2233 4455"));
  assert.ok(!isPlausiblePhone("12345"));
  assert.ok(!isPlausiblePhone("01022334455"));
});

test("errors are classified by code, not message", () => {
  assert.deepEqual(classifyOrderError(new ApiError("NOT_FOUND", "No order matches those details.", 404)), { kind: "not_found" });
  assert.deepEqual(classifyOrderError(new ApiError("ORDER_NOT_CANCELLABLE", "x", 409, { status: "completed" })), { kind: "not_cancellable", reason: "completed" });
  assert.deepEqual(classifyOrderError(new ApiError("INVALID_STATUS_TRANSITION", "x", 409, { from: "cancelled", to: "confirmed" })), { kind: "invalid_transition", from: "cancelled", to: "confirmed" });
  assert.deepEqual(classifyOrderError(new ApiError("INVALID_STATUS_TRANSITION", "x", 409)), { kind: "invalid_transition", from: null, to: null });
  assert.deepEqual(classifyOrderError(new ApiError("RATE_LIMITED", "x", 429)), { kind: "rate_limited" });
  assert.deepEqual(classifyOrderError(new ApiError("NETWORK_ERROR", "x", 0)), { kind: "network" });
  assert.deepEqual(classifyOrderError(new ApiError("FORBIDDEN", "x", 403)), { kind: "forbidden" });
  assert.deepEqual(classifyOrderError(new ApiError("VALIDATION_FAILED", "x", 422, { reason: ["The reason must be at least 3 characters."] })), {
    kind: "validation",
    fields: { reason: "The reason must be at least 3 characters." },
  });
  assert.equal(classifyOrderError(new ApiError("SERVER_ERROR", "boom", 500, undefined, "req-1")).kind, "other");
  assert.equal(classifyOrderError(new Error("x")).kind, "other");
});

test("one generic 'not found' text, in both languages", () => {
  assert.equal(orderFailureText({ kind: "not_found" }, "en"), "No order matches those details.");
  assert.match(orderFailureText({ kind: "not_found" }, "bn"), /অর্ডার/);
  assert.equal(orderFailureText({ kind: "validation", fields: { reason: "Too short" } }, "en"), "Too short");
  assert.equal(orderFailureText({ kind: "other", message: "Boom" }, "en"), "Boom");
});

test("admin query: the review filter is sent as 1 only when on", () => {
  assert.equal(adminOrderQueryParams({ needsReview: true }).needs_review, 1);
  assert.equal(adminOrderQueryParams({ needsReview: false }).needs_review, undefined);
});
