import test from "node:test";
import assert from "node:assert/strict";

import {
  canRequestReturn,
  classifyReturnError,
  clampQuantity,
  emptyReturnForm,
  receiveInputFrom,
  receiveProblems,
  refundBody,
  refundFormProblem,
  refundedSoFar,
  returnFailureText,
  returnFormToPayload,
  returnStepIndex,
  validateReturnForm,
} from "../src/lib/api/returns.ts";
import { vatLine, vatPercentText } from "../src/lib/api/vat.ts";
import { classifyCheckoutError, failureText, reasonText } from "../src/lib/api/checkout.ts";
import { ApiError } from "../src/lib/api/client.ts";

const money = (amount) => ({ amount, currency: "BDT" });
const items = [
  { id: 10, returnable_quantity: 2 },
  { id: 11, returnable_quantity: 0 },
  { id: 12, returnable_quantity: 3 },
];

// ---- return form -> payload ------------------------------------------------------------------------

test("quantities are clamped to returnable_quantity and empty lines are dropped", () => {
  assert.equal(clampQuantity("5", 2), 2);
  assert.equal(clampQuantity("1", 2), 1);
  assert.equal(clampQuantity("-1", 2), 0);
  assert.equal(clampQuantity("abc", 2), 0);
  assert.equal(clampQuantity("1.7", 2), 1);

  const form = emptyReturnForm();
  form.lines = {
    10: { quantity: "9", reason: "damaged", note: "  crushed  " },
    11: { quantity: "1", reason: "damaged", note: "" },
    12: { quantity: "0", reason: "", note: "" },
  };
  form.accountNumber = "017 1122-3344";
  const payload = returnFormToPayload(form, items);
  assert.deepEqual(payload.items, [{ order_item_id: 10, quantity: 2, reason_code: "damaged", note: "crushed" }]);
  assert.equal(payload.refund_method, "bkash");
  assert.equal(payload.refund_account_number, "01711223344");
  assert.equal(payload.refund_account_name, null);
});

test("bank refunds carry the holder and bank name; guests send no images", () => {
  const form = emptyReturnForm();
  form.lines = { 12: { quantity: "1", reason: "wrong_item", note: "" } };
  form.method = "bank";
  form.accountNumber = " 123456 ";
  form.accountName = "A Rahman";
  form.bankName = "BRAC";
  form.images = ["return/a.jpg"];
  const asCustomer = returnFormToPayload(form, items, true);
  assert.deepEqual(asCustomer.images, ["return/a.jpg"]);
  assert.equal(asCustomer.refund_account_number, "123456");
  assert.equal(asCustomer.refund_bank_name, "BRAC");
  assert.equal("images" in returnFormToPayload(form, items, false), false);
});

test("validateReturnForm asks for items, reasons and a valid account", () => {
  const form = emptyReturnForm();
  assert.ok(validateReturnForm(form, items).items);
  form.lines = { 10: { quantity: "1", reason: "", note: "" } };
  form.accountNumber = "123";
  const errors = validateReturnForm(form, items);
  assert.ok(errors.reason);
  assert.ok(errors.account_number);
  form.lines[10].reason = "damaged";
  form.accountNumber = "01711223344";
  assert.deepEqual(validateReturnForm(form, items), {});
  form.method = "bank";
  const bank = validateReturnForm(form, items);
  assert.ok(bank.account_name && bank.bank_name);
});

test("a return can be requested only before the deadline and while units remain", () => {
  const now = new Date("2026-11-29T10:00:00Z");
  assert.equal(canRequestReturn({ return_eligible_until: "2026-12-01T00:00:00Z", items }, now), true);
  assert.equal(canRequestReturn({ return_eligible_until: "2026-11-28T00:00:00Z", items }, now), false);
  assert.equal(canRequestReturn({ return_eligible_until: null, items }, now), false);
  assert.equal(canRequestReturn({ return_eligible_until: "2026-12-01T00:00:00Z", items: [{ returnable_quantity: 0 }] }, now), false);
});

// ---- receive -----------------------------------------------------------------------------------------

test("receive quantities cannot exceed the requested quantity and need one unit", () => {
  const rows = [{ id: 1, quantity: 2 }, { id: 2, quantity: 1 }];
  assert.deepEqual(receiveProblems(rows, [{ id: 1, resellable_quantity: 1, damaged_quantity: 1 }, { id: 2, resellable_quantity: 0, damaged_quantity: 1 }]), []);
  assert.equal(receiveProblems(rows, [{ id: 1, resellable_quantity: 2, damaged_quantity: 1 }, { id: 2, resellable_quantity: 0, damaged_quantity: 0 }])[0].itemId, 1);
  assert.equal(receiveProblems(rows, [{ id: 1, resellable_quantity: 0, damaged_quantity: 0 }, { id: 2, resellable_quantity: 0, damaged_quantity: 0 }])[0].itemId, null);
  assert.equal(receiveProblems(rows, [{ id: 1, resellable_quantity: -1, damaged_quantity: 0 }])[0].itemId, 1);
  assert.deepEqual(receiveInputFrom({ 1: { resellable: "2", damaged: "x" } }, [{ id: 1 }, { id: 2 }]), [
    { id: 1, resellable_quantity: 2, damaged_quantity: 0 },
    { id: 2, resellable_quantity: 0, damaged_quantity: 0 },
  ]);
});

// ---- refund form -------------------------------------------------------------------------------------

test("refund form: reference required for bKash, amount capped, body built in poisha", () => {
  assert.ok(refundFormProblem({ method: "bkash", reference: "", amountPoisha: 100, maxPoisha: 500 }));
  assert.equal(refundFormProblem({ method: "cash", reference: "", amountPoisha: 100, maxPoisha: 500 }), null);
  assert.ok(refundFormProblem({ method: "cash", reference: "", amountPoisha: 600, maxPoisha: 500 }));
  assert.ok(refundFormProblem({ method: "cash", reference: "", amountPoisha: null, maxPoisha: 500 }));
  assert.deepEqual(refundBody({ method: "bkash", reference: " TRX1 ", amountPoisha: 250, note: "" }), { method: "bkash", amount: 250, reference: "TRX1" });
  assert.equal(refundedSoFar([{ amount: money(100), status: "completed" }, { amount: money(50), status: "failed" }, { amount: money(25), status: "pending" }]), 125);
});

// ---- errors ------------------------------------------------------------------------------------------

test("business errors map to messages", () => {
  const closed = classifyReturnError(new ApiError("RETURN_WINDOW_CLOSED", "x", 422, { return_eligible_until: "2026-11-01" }));
  assert.equal(closed.kind, "window_closed");
  assert.match(returnFailureText(closed, "en"), /window/i);

  const over = classifyReturnError(new ApiError("RETURN_QUANTITY_EXCEEDED", "x", 422, { items: [{ order_item_id: 5, requested: 3, returnable: 1 }] }));
  assert.equal(over.kind, "quantity_exceeded");
  assert.match(returnFailureText(over, "en"), /only 1/);

  const exceeds = classifyReturnError(new ApiError("REFUND_EXCEEDS_PAYMENT", "x", 422, { refundable: money(5000) }));
  assert.equal(exceeds.kind, "refund_exceeds_payment");
  assert.match(returnFailureText(exceeds, "en", (m) => `TK${m.amount}`), /TK5000/);
});

test("the return timeline step", () => {
  assert.equal(returnStepIndex("requested"), 0);
  assert.equal(returnStepIndex("pickup_arranged"), 1);
  assert.equal(returnStepIndex("refunded"), 3);
  assert.equal(returnStepIndex("rejected"), -1);
});

// ---- VAT line ----------------------------------------------------------------------------------------

test("VAT percent from basis points", () => {
  assert.equal(vatPercentText(750), "7.5");
  assert.equal(vatPercentText(1500), "15");
  assert.equal(vatPercentText(5), "0.05");
});

test("an inclusive VAT line is a note, an exclusive one is an addition, zero hides it", () => {
  const inc = vatLine({ tax_total: money(7500), tax_inclusive: true, vat_rate_bp: 750 }, "en");
  assert.equal(inc.label, "VAT included (7.5%)");
  assert.equal(inc.added, false);
  const exc = vatLine({ tax_total: money(7500), tax_inclusive: false, vat_rate_bp: 750 }, "en");
  assert.equal(exc.label, "VAT (7.5%)");
  assert.equal(exc.added, true);
  assert.equal(vatLine({ tax_total: money(0), tax_inclusive: true, vat_rate_bp: 750 }, "en"), null);
  assert.equal(vatLine({ tax_total: money(100), tax_inclusive: true, vat_rate_bp: 0 }, "en").label, "VAT included");
  assert.match(vatLine({ tax_total: money(100), tax_inclusive: true, vat_rate_bp: 750 }, "bn").label, /ভ্যাট অন্তর্ভুক্ত \(৭\.৫%\)/);
});

// ---- COD minimum -------------------------------------------------------------------------------------

test("the COD minimum reason names the amount", () => {
  assert.match(reasonText("order_value_below_minimum", "en", money(50000)), /at least/);
  assert.match(reasonText("order_value_below_minimum", "en", money(50000)), /500/);
  assert.match(reasonText("order_value_below_minimum", "en"), /minimum/);
  const failure = classifyCheckoutError(new ApiError("COD_NOT_AVAILABLE", "x", 422, { reasons: ["order_value_below_minimum"], cod_min_order: money(50000) }));
  assert.equal(failure.kind, "cod_not_available");
  assert.match(failureText(failure, "en"), /500/);
});
