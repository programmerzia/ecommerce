import test from "node:test";
import assert from "node:assert/strict";

import { ApiError } from "../src/lib/api/client.ts";
import {
  SHIPMENT_TRANSITIONS,
  legalShipmentMoves,
  shipmentStatusForMove,
  canBookShipment,
  buildBookShipmentInput,
  classifyShipmentError,
  shipmentMoveWarning,
  shipmentStatusLabel,
  CONFIRMED_SHIPMENT_MOVES,
} from "../src/lib/api/shipments.ts";
import { classifyOrderError, orderFailureText, orderStageIndex, statusLabel } from "../src/lib/api/orders.ts";
import { unknownPlaceholders } from "../src/lib/api/admin-notifications.ts";

const allow = (...perms) => (p) => perms.includes(p);

test("legal moves follow the backend map, one status at a time", () => {
  assert.deepEqual(legalShipmentMoves("pending"), ["pickup-requested", "picked-up", "cancel"]);
  assert.deepEqual(legalShipmentMoves("pickup_requested"), ["picked-up", "cancel"]);
  assert.deepEqual(legalShipmentMoves("picked_up"), ["in-transit", "out-for-delivery", "delivered", "delivery-failed", "returned"]);
  assert.deepEqual(legalShipmentMoves("in_transit"), ["out-for-delivery", "delivered", "delivery-failed", "returned"]);
  assert.deepEqual(legalShipmentMoves("out_for_delivery"), ["delivered", "delivery-failed"]);
  assert.deepEqual(legalShipmentMoves("delivery_failed"), ["out-for-delivery", "returned"]);
  for (const done of ["delivered", "returned_to_merchant", "cancelled"]) assert.deepEqual(legalShipmentMoves(done), []);
});

test("a move never reaches the pickup by skipping it, and cancel is only before pickup", () => {
  for (const [from, targets] of Object.entries(SHIPMENT_TRANSITIONS)) {
    if (!["pending", "pickup_requested"].includes(from)) assert.ok(!targets.includes("cancelled"), from);
  }
  assert.ok(!SHIPMENT_TRANSITIONS.pending.includes("delivered"));
  assert.equal(shipmentStatusForMove("returned"), "returned_to_merchant");
  assert.equal(shipmentStatusForMove("cancel"), "cancelled");
});

test("delivered, returned and cancel need a confirm and explain the effect", () => {
  assert.deepEqual([...CONFIRMED_SHIPMENT_MOVES].sort(), ["cancel", "delivered", "returned"]);
  assert.match(shipmentMoveWarning("delivered"), /COD|Cash on Delivery/);
  assert.match(shipmentMoveWarning("returned"), /stock/);
  assert.equal(shipmentMoveWarning("picked-up"), null);
});

test("booking is offered for confirmed or processing orders without a live shipment, with the permission", () => {
  const manage = allow("shipments.manage");
  assert.equal(canBookShipment("confirmed", [], manage), true);
  assert.equal(canBookShipment("processing", [{ status: "cancelled" }], manage), true);
  assert.equal(canBookShipment("processing", [{ status: "pending" }], manage), false);
  assert.equal(canBookShipment("pending_confirmation", [], manage), false);
  assert.equal(canBookShipment("confirmed", [], allow("shipments.view")), false);
});

test("book form: required fields, optional ones left out, COD only when staff typed one", () => {
  const empty = { courierName: "", consignmentId: "", trackingUrl: "", codText: "", weightText: "", note: "" };
  const bad = buildBookShipmentInput(empty);
  assert.equal(bad.input, null);
  assert.ok(bad.errors.courier_name && bad.errors.consignment_id);

  const ok = buildBookShipmentInput({ ...empty, courierName: " Steadfast ", consignmentId: "SF-1" });
  assert.deepEqual(ok.input, { courier_name: "Steadfast", consignment_id: "SF-1" });

  const full = buildBookShipmentInput({ courierName: "Pathao", consignmentId: "P1", trackingUrl: "https://x.test/t/1", codText: "1,060.50", weightText: "800", note: "Fragile" });
  assert.deepEqual(full.input, { courier_name: "Pathao", consignment_id: "P1", tracking_url: "https://x.test/t/1", cod_amount: 106050, weight_grams: 800, note: "Fragile" });

  assert.ok(buildBookShipmentInput({ ...empty, courierName: "Pathao", consignmentId: "1", codText: "12.345" }).errors.cod_amount);
  assert.ok(buildBookShipmentInput({ ...empty, courierName: "Pathao", consignmentId: "1", trackingUrl: "ftp://x" }).errors.tracking_url);
  assert.ok(buildBookShipmentInput({ ...empty, courierName: "Pathao", consignmentId: "1", weightText: "0" }).errors.weight_grams);
});

test("shipment errors are told apart by code", () => {
  assert.deepEqual(classifyShipmentError(new ApiError("ORDER_NOT_SHIPPABLE", "x", 409, { status: "pending_confirmation" })), { kind: "not_shippable" });
  assert.deepEqual(classifyShipmentError(new ApiError("SHIPMENT_ALREADY_EXISTS", "x", 409, { shipment_id: "01ABC" })), { kind: "already_exists", shipmentId: "01ABC" });
  assert.deepEqual(classifyShipmentError(new ApiError("INVALID_STATUS_TRANSITION", "x", 409, { from: "picked_up", to: "cancelled" })), { kind: "invalid_transition", from: "picked_up", to: "cancelled" });
  const v = classifyShipmentError(new ApiError("VALIDATION_FAILED", "x", 422, { cod_amount: ["Too much."], consignment_id: ["Taken."] }));
  assert.deepEqual(v, { kind: "validation", fields: { cod_amount: "Too much.", consignment_id: "Taken." } });
});

test("cancel refused after dispatch says so clearly, in both languages", () => {
  const f = classifyOrderError(new ApiError("ORDER_NOT_CANCELLABLE", "x", 409, { status: "processing", reason: "dispatched" }));
  assert.deepEqual(f, { kind: "not_cancellable", reason: "dispatched" });
  assert.match(orderFailureText(f, "en"), /handed to the courier/);
  assert.match(orderFailureText(f, "bn"), /কুরিয়ার/);
  const done = classifyOrderError(new ApiError("ORDER_NOT_CANCELLABLE", "x", 409, { status: "completed" }));
  assert.equal(done.reason, "completed");
});

test("every display status maps to a stage and has a Bangla label", () => {
  const labels = ["Pending Payment", "Pending Confirmation", "Confirmed", "Processing", "Ready to Ship", "Shipped", "Out for Delivery", "Delivered", "Cancelled", "Return Requested", "Returned", "Refunded"];
  for (const l of labels) {
    const stage = orderStageIndex(l);
    assert.ok(stage >= 0 && stage <= 4, l);
    assert.notEqual(statusLabel(l, "bn"), l, `${l} needs a Bangla label`);
  }
  assert.equal(orderStageIndex("Ready to Ship"), 2);
  assert.equal(orderStageIndex("Shipped"), 3);
  assert.equal(orderStageIndex("Out for Delivery"), 3);
  assert.equal(orderStageIndex("Delivered"), 4);
});

test("shipment status labels exist in both languages", () => {
  for (const s of Object.keys(SHIPMENT_TRANSITIONS)) {
    assert.notEqual(shipmentStatusLabel(s, "bn"), s.replace(/_/g, " "));
    assert.ok(shipmentStatusLabel(s, "en"));
  }
});

test("template placeholders: the ones the event does not allow are found", () => {
  assert.deepEqual(unknownPlaceholders("{store}: {order_number} {tracking_url}", ["store", "order_number"]), ["tracking_url"]);
  assert.deepEqual(unknownPlaceholders("no placeholders", ["store"]), []);
});
