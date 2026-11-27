import test from "node:test";
import assert from "node:assert/strict";

import { ApiError } from "../src/lib/api/client.ts";
import {
  classifyStaffError,
  emptyStaffForm,
  roleLabel,
  sameRoles,
  staffFailureText,
  staffFormToPayload,
  staffToForm,
} from "../src/lib/api/admin-staff.ts";
import { settingFieldErrors, settingsDraftToPayload, settingsToDraft, settingToText, textToSettingValue } from "../src/lib/api/admin-settings.ts";
import { bpToPercentLabel } from "../src/lib/api/admin-reports.ts";
import { riskReasonLabel } from "../src/lib/api/admin-risk.ts";
import { applyOrderUpdate } from "../src/lib/api/orders.ts";
import { classifyCheckoutError, failureText } from "../src/lib/api/checkout.ts";

const member = { id: 7, name: "Rafi", email: "rafi@example.test", phone: "01711223344", is_active: true, roles: ["order-manager"], last_login_at: null, created_at: "2026-11-27T08:00:00+00:00" };

test("staff form: create needs name, email and a 10 character password", () => {
  assert.equal(staffFormToPayload(emptyStaffForm(), null, true).ok, false);
  const short = staffFormToPayload({ ...emptyStaffForm(), name: "A", email: "a@b.co", password: "short" }, null, true);
  assert.ok(short.errors.password);
  const bad = staffFormToPayload({ ...emptyStaffForm(), name: "A", email: "nope", password: "longenoughpw" }, null, true);
  assert.ok(bad.errors.email);
  const ok = staffFormToPayload({ ...emptyStaffForm(), name: " Asha ", email: "asha@example.test", password: "longenoughpw", roles: ["admin"] }, null, true);
  assert.deepEqual(ok.payload, { name: "Asha", email: "asha@example.test", password: "longenoughpw", roles: ["admin"] });
});

test("staff form: roles are only sent on create when the caller may manage roles", () => {
  const form = { ...emptyStaffForm(), name: "A", email: "a@b.co", password: "longenoughpw", roles: ["admin"] };
  assert.equal("roles" in staffFormToPayload(form, null, false).payload, false);
});

test("staff form: an update sends only what changed and never an empty password", () => {
  const unchanged = staffFormToPayload(staffToForm(member), member, true);
  assert.deepEqual(unchanged.payload, {});
  const changed = staffFormToPayload({ ...staffToForm(member), name: "Rafi H", phone: "" }, member, true);
  assert.deepEqual(changed.payload, { name: "Rafi H", phone: null });
  assert.ok(staffFormToPayload({ ...staffToForm(member), password: "short" }, member, true).errors.password);
  assert.equal(staffFormToPayload({ ...staffToForm(member), password: "anotherlongpw" }, member, true).payload.password, "anotherlongpw");
});

test("staff roles compare without regard to order", () => {
  assert.equal(sameRoles(["a", "b"], ["b", "a"]), true);
  assert.equal(sameRoles(["a"], ["a", "b"]), false);
  assert.equal(roleLabel("order-manager"), "Order manager");
});

test("staff failures: the three rules of the API each get their own sentence", () => {
  assert.equal(classifyStaffError(new ApiError("LAST_SUPER_ADMIN", "x", 409)), "last_super_admin");
  assert.equal(classifyStaffError(new ApiError("CANNOT_CHANGE_OWN_ACCESS", "x", 409)), "own_access");
  assert.equal(classifyStaffError(new ApiError("FORBIDDEN", "x", 403)), "forbidden");
  assert.equal(classifyStaffError(new ApiError("SERVER_ERROR", "x", 500)), "other");
  assert.equal(classifyStaffError(new Error("x")), "other");
  assert.equal(staffFailureText("other"), null);
  assert.match(staffFailureText("last_super_admin"), /only active super admin/);
  assert.match(staffFailureText("own_access"), /your own/);
});

const settings = [
  { key: "cod_limit", group: "orders", type: "money", description: "", value: { amount: 1500000, currency: "BDT" }, default: { amount: 1500000, currency: "BDT" } },
  { key: "return_window_days", group: "returns", type: "int", description: "", value: 7, default: 7 },
  { key: "vat_rate_bp", group: "tax", type: "int", description: "", value: 750, default: 0 },
  { key: "store_name", group: "store", type: "string", description: "", value: "My Store", default: "My Store" },
];

test("settings: money shows in taka, VAT in percent, the rest as typed", () => {
  const draft = settingsToDraft(settings);
  assert.deepEqual(draft, { cod_limit: "15000", return_window_days: "7", vat_rate_bp: "7.5", store_name: "My Store" });
  assert.equal(settingToText(settings[2], 0), "0");
});

test("settings: taka become integer poisha by string parsing, percent becomes basis points", () => {
  assert.equal(textToSettingValue(settings[0], "15,000.10"), 1500010);
  assert.equal(textToSettingValue(settings[0], "1450.1"), 145010); // no float rounding trap
  assert.equal(textToSettingValue(settings[0], "1.234"), undefined);
  assert.equal(textToSettingValue(settings[0], "-5"), undefined);
  assert.equal(textToSettingValue(settings[2], "15"), 1500);
  assert.equal(textToSettingValue(settings[2], "7.5"), 750);
  assert.equal(textToSettingValue(settings[2], "0"), 0);
  assert.equal(textToSettingValue(settings[2], "101"), undefined);
  assert.equal(textToSettingValue(settings[1], "30"), 30);
  assert.equal(textToSettingValue(settings[1], "3.5"), undefined);
  assert.equal(textToSettingValue(settings[3], " Vivacom "), " Vivacom ");
});

test("settings: only changed values are sent, bad ones are reported by key", () => {
  const draft = settingsToDraft(settings);
  assert.deepEqual(settingsDraftToPayload(settings, draft), { ok: true, changes: {} });
  assert.deepEqual(settingsDraftToPayload(settings, { ...draft, cod_limit: "20000", vat_rate_bp: "15" }), { ok: true, changes: { cod_limit: 2000000, vat_rate_bp: 1500 } });
  const bad = settingsDraftToPayload(settings, { ...draft, cod_limit: "lots", return_window_days: "x" });
  assert.equal(bad.ok, false);
  assert.deepEqual(Object.keys(bad.errors).sort(), ["cod_limit", "return_window_days"]);
});

test("settings: API field names lose their settings. prefix", () => {
  assert.deepEqual(settingFieldErrors({ "settings.cod_limit": ["must be at least 0"], "settings.nope": ["Unknown setting."] }), { cod_limit: "must be at least 0", nope: "Unknown setting." });
});

test("dashboard: basis points read as percent", () => {
  assert.equal(bpToPercentLabel(null), "-");
  assert.equal(bpToPercentLabel(9090), "90.9%");
  assert.equal(bpToPercentLabel(5000), "50%");
  assert.equal(bpToPercentLabel(10000), "100%");
  assert.equal(bpToPercentLabel(905), "9.05%");
});

test("risk reasons have plain words and unknown ones stay readable", () => {
  assert.match(riskReasonLabel("cod_value_over_threshold"), /threshold/);
  assert.match(riskReasonLabel("phone_blocklisted"), /blocklist/);
  assert.equal(riskReasonLabel("some_new_reason"), "some new reason");
});

test("a list row follows the review flag the server returns", () => {
  const row = { id: "1", status: "pending_confirmation", display_status: "Pending", payment_status: "pending", needs_review: true, risk_reasons: ["phone_blocklisted"] };
  const confirmed = applyOrderUpdate(row, { status: "confirmed", display_status: "Confirmed", payment_status: "pending", needs_review: false });
  assert.equal(confirmed.needs_review, false);
  assert.deepEqual(confirmed.risk_reasons, []);
  const noFlag = applyOrderUpdate(row, { status: "confirmed", display_status: "Confirmed", payment_status: "pending" });
  assert.equal(noFlag.needs_review, true);
});

test("checkout: PHONE_BLOCKED gets a neutral message that never says blocked", () => {
  const failure = classifyCheckoutError(new ApiError("PHONE_BLOCKED", "This phone cannot place cash on delivery orders.", 403));
  assert.equal(failure.kind, "phone_blocked");
  for (const language of ["en", "bn"]) {
    const text = failureText(failure, language);
    assert.ok(text.length > 20);
    assert.doesNotMatch(text, /block/i);
  }
  assert.match(failureText(failure, "en"), /support/i);
});
