import test from "node:test";
import assert from "node:assert/strict";

import {
  FALLBACK_SETTINGS,
  normalizePublicSettings,
  socialLinks,
  storeInfoFrom,
  topbarMessage,
  whatsappDigits,
  whatsappLink,
  returnWindowText,
} from "../src/lib/api/settings.ts";
import { inputKind, isValidUrl, orderGroups, settingsDraftToPayload, settingToText, textToSettingValue } from "../src/lib/api/admin-settings.ts";
import { badgeText, applyRead, applyReadAll, inboxBody, inboxHref, inboxTitle } from "../src/lib/api/notifications.ts";
import { driverHelp, smsFormToPayload, smsToForm, validateSmsForm, sentTodayText } from "../src/lib/api/admin-sms.ts";
import { canResend } from "../src/lib/api/admin-notifications.ts";

const full = {
  store_name: "Shobuj Shop", store_name_bn: "সবুজ শপ", store_phone: "+8801711223344", store_email: "hi@shop.test", store_address: "Dhaka", store_address_bn: "ঢাকা",
  whatsapp_number: "01711223344", facebook_url: "https://facebook.com/shop", instagram_url: "", youtube_url: "javascript:alert(1)", tiktok_url: "",
  topbar_message_en: "Eid sale", topbar_message_bn: "", store_logo_url: "", free_delivery_threshold: { amount: 250000, currency: "BDT" },
  cod_limit: { amount: 1000000, currency: "BDT" }, return_window_days: 3, vat_rate_bp: 1500, vat_inclusive: false,
};

test("public settings: a full response is mapped and a missing vat_bin reads as empty", () => {
  const s = normalizePublicSettings(full);
  assert.equal(s.store_name, "Shobuj Shop");
  assert.equal(s.free_delivery_threshold.amount, 250000);
  assert.equal(s.vat_inclusive, false);
  assert.equal(s.vat_bin, "");
  assert.equal(normalizePublicSettings({ ...full, vat_bin: " 000123 " }).vat_bin, "000123");
});

test("public settings: garbage and an empty response fall back instead of throwing", () => {
  assert.deepEqual(normalizePublicSettings(null), FALLBACK_SETTINGS);
  assert.deepEqual(normalizePublicSettings("nope"), FALLBACK_SETTINGS);
  const s = normalizePublicSettings({ store_name: "", cod_limit: { amount: "x" }, return_window_days: -1, free_delivery_threshold: 5 });
  assert.equal(s.store_name, FALLBACK_SETTINGS.store_name);
  assert.equal(s.cod_limit.amount, FALLBACK_SETTINGS.cod_limit.amount);
  assert.equal(s.return_window_days, 7);
  assert.equal(s.free_delivery_threshold.amount, 200000);
});

test("top bar: the admin's message wins, then the other language, then one built from the free-delivery threshold", () => {
  const s = normalizePublicSettings(full);
  assert.equal(topbarMessage(s, "en"), "Eid sale");
  assert.equal(topbarMessage(s, "bn"), "Eid sale"); // no Bangla text: the English one beats nothing
  const empty = normalizePublicSettings({ ...full, topbar_message_en: "" });
  assert.match(topbarMessage(empty, "en"), /Free delivery on orders of .*2,500/);
  assert.doesNotMatch(topbarMessage(empty, "en"), /FREESHIP|EMI/);
  assert.equal(topbarMessage(normalizePublicSettings({ ...full, topbar_message_en: "", free_delivery_threshold: { amount: 0 } }), "en"), "");
});

test("whatsapp: local, plus and country-code forms all become one wa.me link; empty hides it", () => {
  for (const n of ["01711223344", "+8801711223344", "8801711223344", "+880 1711-223344"]) assert.equal(whatsappDigits(n), "8801711223344");
  assert.equal(whatsappLink(normalizePublicSettings(full), "Hi there"), "https://wa.me/8801711223344?text=Hi%20there");
  assert.equal(whatsappLink(normalizePublicSettings({ ...full, whatsapp_number: "" }), "x"), null);
});

test("social links: empty and non-http values are left out", () => {
  assert.deepEqual(socialLinks(normalizePublicSettings(full)).map((l) => l.key), ["facebook"]);
  assert.deepEqual(socialLinks(FALLBACK_SETTINGS), []);
});

test("store info follows the language, return window is hidden at 0 days", () => {
  const s = normalizePublicSettings({ ...full, vat_bin: "123" });
  assert.equal(storeInfoFrom(s, "bn").name, "সবুজ শপ");
  assert.equal(storeInfoFrom(s, "en").name, "Shobuj Shop");
  assert.equal(storeInfoFrom(s, "en").vatBin, "123");
  assert.equal(storeInfoFrom(normalizePublicSettings({ ...full, store_address_bn: "" }), "bn").address, "Dhaka");
  assert.equal(returnWindowText(s, "bn"), "৩");
  assert.equal(returnWindowText(normalizePublicSettings({ ...full, return_window_days: 0 }), "en"), null);
});

const money = { key: "cod_limit", type: "money" };
const bool = { key: "vat_inclusive", type: "bool" };

test("settings form: money is typed in taka and sent as poisha through the string parser", () => {
  assert.equal(textToSettingValue(money, "1500"), 150000);
  assert.equal(textToSettingValue(money, "1,500.50"), 150050);
  assert.equal(textToSettingValue(money, "19.99"), 1999); // 19.99 * 100 is 1998.9999999999998 in floats
  assert.equal(textToSettingValue(money, "abc"), undefined);
  assert.equal(settingToText(money, { amount: 150050, currency: "BDT" }), "1500.50");
});

test("settings form: bool, url and input kinds", () => {
  assert.equal(inputKind(bool), "bool");
  assert.equal(inputKind({ key: "facebook_url", type: "string" }), "url");
  assert.equal(inputKind({ key: "store_address", type: "string" }), "textarea");
  assert.equal(inputKind({ key: "vat_rate_bp", type: "int" }), "percent");
  assert.equal(settingToText(bool, true), "true");
  assert.equal(textToSettingValue(bool, "false"), false);
  assert.equal(isValidUrl(""), true);
  assert.equal(isValidUrl("https://facebook.com/x"), true);
  assert.equal(isValidUrl("facebook.com/x"), false);
  assert.equal(isValidUrl("javascript:alert(1)"), false);
});

test("settings form: only the changed settings of a group are sent, bad urls are reported by key", () => {
  const group = [
    { key: "facebook_url", group: "store", type: "string", description: "", value: "", default: "" },
    { key: "vat_inclusive", group: "tax", type: "bool", description: "", value: true, default: true },
  ];
  const ok = settingsDraftToPayload(group, { facebook_url: "https://facebook.com/shop", vat_inclusive: "true" });
  assert.deepEqual(ok, { ok: true, changes: { facebook_url: "https://facebook.com/shop" } });
  const bad = settingsDraftToPayload(group, { facebook_url: "nope", vat_inclusive: "false" });
  assert.equal(bad.ok, false);
  assert.ok(bad.errors.facebook_url);
});

test("settings tabs: known groups first in a fixed order, unknown ones after", () => {
  assert.deepEqual(orderGroups(["returns", "zeta", "store", "tax", "orders", "alpha", "shipping"]), ["store", "orders", "shipping", "tax", "returns", "alpha", "zeta"]);
});

test("sms form: the key is sent only when typed, cleared only when ticked, and never shown", () => {
  const saved = { driver: "onecodesoft", drivers: ["log", "onecodesoft"], base_url: "https://bulk.test", sender_id: "SHOP", sid: "", has_token: true, sending_enabled: true, daily_limit: 500, sent_today: 3 };
  const form = smsToForm(saved);
  assert.equal(form.api_token, "");
  let body = smsFormToPayload(form);
  assert.equal("api_token" in body, false);
  assert.equal("clear_token" in body, false);
  assert.equal("sid" in body, false); // not a OneCodeSoft field
  assert.equal(body.daily_limit, 500);
  body = smsFormToPayload({ ...form, api_token: " secret " });
  assert.equal(body.api_token, "secret");
  body = smsFormToPayload({ ...form, clear_token: true });
  assert.equal(body.clear_token, true);
  assert.equal(smsFormToPayload({ ...form, driver: "log" }).base_url, undefined);
  assert.equal(smsFormToPayload({ ...form, driver: "ssl_wireless", sid: "S1" }).sid, "S1");
});

test("sms form: OneCodeSoft needs an https base URL, SSL Wireless does not, the limit is a whole number", () => {
  const base = { driver: "onecodesoft", base_url: "", sender_id: "", sid: "", api_token: "", clear_token: false, sending_enabled: true, daily_limit: "0" };
  assert.ok(validateSmsForm(base).base_url);
  assert.ok(validateSmsForm({ ...base, base_url: "http://x.test" }).base_url);
  assert.deepEqual(validateSmsForm({ ...base, base_url: "https://x.test" }), {});
  assert.deepEqual(validateSmsForm({ ...base, driver: "ssl_wireless" }), {});
  assert.ok(validateSmsForm({ ...base, base_url: "https://x.test", daily_limit: "-1" }).daily_limit);
  assert.ok(driverHelp("onecodesoft").en.includes("Dashboard > API"));
  assert.equal(sentTodayText(42, 500), "42 of 500 today");
  assert.equal(sentTodayText(42, 0), "42 today (no limit)");
});

test("notification log: only failed rows can be resent", () => {
  assert.equal(canResend({ status: "failed" }), true);
  assert.equal(canResend({ status: "sent" }), false);
  assert.equal(canResend({ status: "queued" }), false);
});

const n = (id, read_at = null, order = "01JC") => ({ id, type: "order.placed", title_en: "Order received", title_bn: "অর্ডার পেয়েছি", body_en: "En body", body_bn: "", order_public_id: order, read_at, created_at: "2026-11-29T09:00:00Z" });

test("inbox: Bangla when the locale is Bangla and the text exists, else English", () => {
  assert.equal(inboxTitle(n("a"), "bn"), "অর্ডার পেয়েছি");
  assert.equal(inboxTitle(n("a"), "en"), "Order received");
  assert.equal(inboxBody(n("a"), "bn"), "En body");
  assert.equal(inboxHref(n("a")), "/account/orders/01JC");
  assert.equal(inboxHref(n("a", null, null)), null);
});

test("inbox: the badge caps at 9+, reading keeps the count honest, mark-all reads everything", () => {
  assert.equal(badgeText(0), "");
  assert.equal(badgeText(4), "4");
  assert.equal(badgeText(25), "9+");
  const items = [n("a"), n("b", "2026-11-29T10:00:00Z")];
  const one = applyRead(items, 3, "a", "NOW");
  assert.equal(one.unread, 2);
  assert.equal(one.items[0].read_at, "NOW");
  assert.equal(applyRead(items, 3, "b").unread, 3); // already read: no double count
  assert.equal(applyRead(items, 0, "zzz").unread, 0);
  assert.equal(applyRead([n("a")], 0, "a").unread, 0); // never negative
  assert.ok(applyReadAll(items, "NOW").every((x) => x.read_at));
});
