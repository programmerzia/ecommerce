import test from "node:test";
import assert from "node:assert/strict";

import { can, toCustomer } from "../src/lib/api/auth.ts";
import { ApiError } from "../src/lib/api/client.ts";
import { describeAuthError, OTP_LENGTH } from "../src/components/auth/otp-errors.ts";
import { etaLabel, pickDefaultId, locationName } from "../src/components/checkout/address-logic.ts";

const staff = (permissions) => ({ id: 1, name: "A", email: "a@x.com", roles: [], permissions });

test("can() is true only for a permission the staff member holds", () => {
  assert.equal(can(staff(["orders.view", "orders.manage"]), "orders.manage"), true);
  assert.equal(can(staff(["orders.view"]), "orders.manage"), false);
  assert.equal(can(staff([]), "orders.view"), false);
});

test("can() is false when nobody is signed in", () => {
  assert.equal(can(null, "orders.view"), false);
});

test("toCustomer maps API nulls to what the storefront components expect", () => {
  const c = toCustomer({ id: "01H", phone: "01711223344", name: null, email: null, locale: "en", phone_verified: true });
  assert.deepEqual(c, { id: "01H", name: "", phone: "01711223344", email: undefined });
});

test("OTP errors are chosen by code and use retry_after", () => {
  const limited = new ApiError("OTP_RATE_LIMITED", "server text", 429, { retry_after: 840 });
  assert.match(describeAuthError(limited, "en"), /14 minutes/);
  assert.match(describeAuthError(new ApiError("OTP_RATE_LIMITED", "x", 429, { retry_after: 45 }), "en"), /45 seconds/);
  assert.match(describeAuthError(new ApiError("OTP_INVALID", "server text", 422), "en"), /wrong or has expired/);
  const invalid = new ApiError("VALIDATION_FAILED", "Invalid", 422, { phone: ["The phone is not a valid number."] });
  assert.equal(describeAuthError(invalid, "en"), "The phone is not a valid number.");
  assert.equal(OTP_LENGTH, 6);
});

test("pickDefaultId prefers the named location, else the first", () => {
  const list = [
    { id: 5, name_en: "Barishal", name_bn: "বরিশাল" },
    { id: 3, name_en: "Dhaka", name_bn: "ঢাকা" },
  ];
  assert.equal(pickDefaultId(list, "Dhaka"), 3);
  assert.equal(pickDefaultId(list), 5);
  assert.equal(pickDefaultId([], "Dhaka"), null);
  assert.equal(locationName(list[1], "bn"), "ঢাকা");
});

test("etaLabel formats the server's ETA range", () => {
  assert.equal(etaLabel({ min: 1, max: 2 }, "en"), "Estimated 1-2 days delivery");
  assert.equal(etaLabel({ min: 1, max: 1 }, "en"), "Estimated 1 day delivery");
  assert.equal(etaLabel({ min: 3, max: 5 }, "bn"), "আনুমানিক ৩-৫ দিনে ডেলিভারি");
});
