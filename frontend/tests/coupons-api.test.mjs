import test from "node:test";
import assert from "node:assert/strict";

import {
  parsePercentToBps,
  bpsToPercentText,
  couponFormToPayload,
  couponToForm,
  emptyCouponForm,
  couponErrorText,
  couponDetails,
  couponFieldErrors,
  localInputToIso,
  isoToLocalInput,
} from "../src/lib/api/coupons.ts";
import { classifyCheckoutError, failureText } from "../src/lib/api/checkout.ts";
import { ApiError } from "../src/lib/api/client.ts";

const money = (amount) => ({ amount, currency: "BDT" });

// ---- percent -> basis points ----------------------------------------------------------------------

test("parsePercentToBps converts by string maths", () => {
  assert.equal(parsePercentToBps("10"), 1000);
  assert.equal(parsePercentToBps("12.5"), 1250);
  assert.equal(parsePercentToBps("12.50"), 1250);
  assert.equal(parsePercentToBps("0.01"), 1);
  assert.equal(parsePercentToBps("100"), 10000);
  assert.equal(parsePercentToBps(" 7.5% "), 750);
  assert.equal(parsePercentToBps("১০"), 1000);
  // 0.29 * 100 === 28.999999999999996 in IEEE doubles
  assert.equal(parsePercentToBps("0.29"), 29);
  assert.equal(parsePercentToBps("33.07"), 3307);
});

test("parsePercentToBps rejects what is not a percentage of 0.01 to 100", () => {
  for (const bad of ["", "0", "0.00", "100.01", "101", "-5", "1.234", "abc", "1e2", "10 20"]) assert.equal(parsePercentToBps(bad), null, bad);
});

test("bpsToPercentText is the inverse for editing", () => {
  assert.equal(bpsToPercentText(1000), "10");
  assert.equal(bpsToPercentText(1250), "12.5");
  assert.equal(bpsToPercentText(1), "0.01");
  assert.equal(bpsToPercentText(3307), "33.07");
  assert.equal(bpsToPercentText(10000), "100");
  for (const bps of [1, 9, 10, 99, 750, 1250, 3307, 10000]) assert.equal(parsePercentToBps(bpsToPercentText(bps)), bps);
});

// ---- form -> payload ------------------------------------------------------------------------------

const fixedForm = () => ({ ...emptyCouponForm(), code: " eid 50 ", nameEn: "Fifty off", nameBn: "৫০ টাকা ছাড়", type: "fixed", valueTaka: "150.50", minOrderTaka: "1,500" });

test("a fixed coupon becomes integer poisha and carries no percentage fields", () => {
  const r = couponFormToPayload(fixedForm());
  assert.ok(r.ok);
  assert.equal(r.payload.code, "EID50");
  assert.equal(r.payload.value, 15050);
  assert.equal(r.payload.min_order_amount, 150000);
  assert.ok(!("value_bps" in r.payload));
  assert.ok(!("max_discount_amount" in r.payload));
  assert.equal(r.payload.usage_limit, null);
  assert.equal(r.payload.usage_limit_per_customer, null);
  assert.equal(r.payload.starts_at, null);
  assert.equal(r.payload.is_active, true);
});

test("a percentage coupon sends basis points and a poisha cap (or null)", () => {
  const base = { ...emptyCouponForm(), code: "EID10", nameEn: "10%", nameBn: "১০%", type: "percentage", percent: "10", maxDiscountTaka: "500", usageLimit: "1", usageLimitPerCustomer: "1" };
  const r = couponFormToPayload(base);
  assert.ok(r.ok);
  assert.equal(r.payload.value_bps, 1000);
  assert.equal(r.payload.max_discount_amount, 50000);
  assert.equal(r.payload.usage_limit, 1);
  assert.ok(!("value" in r.payload));
  const uncapped = couponFormToPayload({ ...base, maxDiscountTaka: "" });
  assert.ok(uncapped.ok);
  assert.equal(uncapped.payload.max_discount_amount, null);
});

test("a free-delivery coupon sends no value at all", () => {
  const r = couponFormToPayload({ ...emptyCouponForm(), code: "FREESHIP", nameEn: "Free", nameBn: "ফ্রি", type: "free_delivery" });
  assert.ok(r.ok);
  for (const key of ["value", "value_bps", "max_discount_amount"]) assert.ok(!(key in r.payload), key);
});

test("the form reports the API's field names", () => {
  const r = couponFormToPayload({ ...emptyCouponForm(), code: "x", type: "percentage", percent: "150", minOrderTaka: "1.234", usageLimit: "0", usageLimitPerCustomer: "two" });
  assert.ok(!r.ok);
  for (const key of ["code", "name_en", "name_bn", "value_bps", "min_order_amount", "usage_limit", "usage_limit_per_customer"]) assert.ok(key in r.errors, key);
  const noValue = couponFormToPayload({ ...fixedForm(), valueTaka: "" });
  assert.ok(!noValue.ok && "value" in noValue.errors);
});

test("the end must come after the start", () => {
  const r = couponFormToPayload({ ...fixedForm(), startsAt: "2026-12-10T10:00", endsAt: "2026-12-01T10:00" });
  assert.ok(!r.ok);
  assert.ok(r.errors.ends_at);
});

test("an edit only sends the code when it changed", () => {
  const same = couponFormToPayload({ ...fixedForm(), code: "eid50" }, { code: "EID50" });
  assert.ok(same.ok);
  assert.ok(!("code" in same.payload));
  const changed = couponFormToPayload({ ...fixedForm(), code: "EID60" }, { code: "EID50" });
  assert.ok(changed.ok);
  assert.equal(changed.payload.code, "EID60");
});

test("couponToForm and back round-trips what staff see", () => {
  const coupon = {
    id: 7, code: "EID10", name_en: "10%", name_bn: "১০%", description_en: null, description_bn: "বিবরণ",
    type: "percentage", value: null, value_bps: 1250, max_discount_amount: money(50050), min_order_amount: money(300000),
    usage_limit: 100, usage_limit_per_customer: null, used_count: 3, first_order_only: true, is_public: false, is_active: true,
    status: "active", starts_at: null, ends_at: "2026-12-31T17:59:00+00:00", product_ids: [4], category_ids: [14], created_at: "", updated_at: "",
  };
  const form = couponToForm(coupon);
  assert.equal(form.percent, "12.5");
  assert.equal(form.maxDiscountTaka, "500.50");
  assert.equal(form.minOrderTaka, "3000");
  assert.equal(form.usageLimitPerCustomer, "");
  const r = couponFormToPayload(form, coupon);
  assert.ok(r.ok);
  assert.equal(r.payload.value_bps, 1250);
  assert.equal(r.payload.max_discount_amount, 50050);
  assert.equal(r.payload.min_order_amount, 300000);
  assert.deepEqual(r.payload.product_ids, [4]);
  assert.equal(r.payload.ends_at, "2026-12-31T17:59:00.000Z");
});

test("datetime-local round trip", () => {
  assert.equal(localInputToIso(""), null);
  assert.equal(localInputToIso("nonsense"), undefined);
  assert.equal(isoToLocalInput("2026-12-31T10:30:00Z"), isoToLocalInput(localInputToIso(isoToLocalInput("2026-12-31T10:30:00Z"))));
});

test("couponFieldErrors folds indexed keys onto their field", () => {
  assert.deepEqual(couponFieldErrors({ "product_ids.1": ["Unknown product."], code: ["Taken."] }), { product_ids: "Unknown product.", code: "Taken." });
});

// ---- error words ----------------------------------------------------------------------------------

const CODES = ["COUPON_INVALID", "COUPON_NOT_STARTED", "COUPON_EXPIRED", "COUPON_USAGE_LIMIT", "COUPON_FIRST_ORDER_ONLY", "COUPON_CUSTOMER_LIMIT", "COUPON_NOT_APPLICABLE", "COUPON_MIN_SPEND"];

test("every coupon code has its own English and Bangla sentence", () => {
  const seen = new Set();
  for (const code of CODES) {
    const details = code === "COUPON_MIN_SPEND" ? { short_by: money(20000) } : null;
    const en = couponErrorText({ code, message: "SERVER", details }, "en");
    const bn = couponErrorText({ code, message: "SERVER", details }, "bn");
    assert.ok(en && bn, code);
    assert.notEqual(en, "SERVER", code);
    assert.match(bn, /[ঀ-৿]/, `${code} has Bangla text`);
    assert.ok(!seen.has(en), `${code} is distinct`);
    seen.add(en);
  }
});

test("min spend says how much more to add, from short_by", () => {
  const details = { min_order_amount: money(300000), short_by: money(125050) };
  assert.equal(couponErrorText({ code: "COUPON_MIN_SPEND", details }, "en"), "Add ৳ 1,250.50 more to use this coupon.");
  assert.match(couponErrorText({ code: "COUPON_MIN_SPEND", details }, "en"), /^Add ৳.*more to use this coupon\.$/);
  assert.match(couponErrorText({ code: "COUPON_MIN_SPEND", details }, "bn"), /আরও/);
  // only the minimum known
  assert.match(couponErrorText({ code: "COUPON_MIN_SPEND", details: { min_order_amount: money(300000) } }, "en"), /minimum order/);
  // nothing known: the cart state carries just the server sentence
  assert.equal(couponErrorText({ code: "COUPON_MIN_SPEND", message: "Spend at least ৳3000.00 to use this coupon." }, "en"), "Spend at least ৳3000.00 to use this coupon.");
});

test("unknown codes use the server message, then a generic line", () => {
  assert.equal(couponErrorText({ code: "SOMETHING_NEW", message: "From the server." }, "en"), "From the server.");
  assert.match(couponErrorText({ code: "UNEXPECTED" }, "en"), /could not be applied/);
});

test("not-started mentions the date", () => {
  const text = couponErrorText({ code: "COUPON_NOT_STARTED", details: { starts_at: "2026-12-01T00:00:00+06:00" } }, "en");
  assert.match(text, /starts on 1 Dec 2026/);
});

test("couponDetails reads errors directly or under errors.details", () => {
  assert.deepEqual(couponDetails({ short_by: money(5) }), { short_by: money(5) });
  assert.deepEqual(couponDetails({ details: { short_by: money(5) } }).short_by, money(5));
  assert.equal(couponDetails(undefined), null);
});

// ---- place-order coupon failures ------------------------------------------------------------------

test("a COUPON_* place-order failure is classified with its details", () => {
  const f = classifyCheckoutError(new ApiError("COUPON_MIN_SPEND", "Spend more", 422, { short_by: money(20000), min_order_amount: money(300000) }));
  assert.equal(f.kind, "coupon");
  assert.match(failureText(f, "en"), /Add ৳.* more/);
  const g = classifyCheckoutError(new ApiError("COUPON_USAGE_LIMIT", "gone", 422));
  assert.equal(g.kind, "coupon");
  assert.match(failureText(g, "en"), /fully used/);
  assert.match(failureText(g, "bn"), /[ঀ-৿]/);
});
