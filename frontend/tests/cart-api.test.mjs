import test from "node:test";
import assert from "node:assert/strict";

import {
  encodeGuestToken,
  generateGuestToken,
  isValidGuestToken,
  isBuyable,
  lineForVariant,
  lineNotices,
  lineNoticeText,
  removedNoticeText,
  itemName,
  itemVariantLabel,
  cartItemImage,
  parseLocalWishlist,
} from "../src/lib/api/cart.ts";

const money = (amount) => ({ amount, currency: "BDT" });

const line = (over = {}) => ({
  id: 12, variant_id: 55, product_id: 9, product_slug: "earbuds", sku: "WE-BLK",
  name_en: "Wireless Earbuds", name_bn: "ওয়্যারলেস ইয়ারবাড", variant_label_en: "Midnight Black", variant_label_bn: "মধ্যরাত কালো",
  image: "https://x/a.jpg", thumbnail_url: "https://x/a_thumb.jpg",
  quantity: 2, requested_quantity: 2, max_quantity: 5, in_stock: true,
  unit_price: money(90000), previous_unit_price: null, line_total: money(180000), price_changed: false, quantity_adjusted: false,
  ...over,
});

// ---- guest token -------------------------------------------------------------------------------

test("encodeGuestToken is base64url without padding and matches the API's pattern", () => {
  const bytes = Uint8Array.from({ length: 32 }, (_, i) => 255 - i * 7);
  const token = encodeGuestToken(bytes);
  assert.equal(token.length, 43);
  assert.match(token, /^[A-Za-z0-9_-]{43}$/);
  assert.equal(isValidGuestToken(token), true);
  // 0xfb 0xff 0xbf would be "+/+/" in plain base64
  assert.equal(encodeGuestToken(Uint8Array.from([0xfb, 0xff, 0xbf])), "-_-_");
});

test("generateGuestToken draws from the crypto RNG and never repeats", () => {
  const tokens = new Set(Array.from({ length: 50 }, generateGuestToken));
  assert.equal(tokens.size, 50);
  for (const t of tokens) assert.equal(isValidGuestToken(t), true);
});

test("isValidGuestToken enforces 32..128 characters of A-Za-z0-9_-", () => {
  assert.equal(isValidGuestToken("a".repeat(31)), false);
  assert.equal(isValidGuestToken("a".repeat(32)), true);
  assert.equal(isValidGuestToken("a".repeat(128)), true);
  assert.equal(isValidGuestToken("a".repeat(129)), false);
  assert.equal(isValidGuestToken("a".repeat(31) + "+"), false);
  assert.equal(isValidGuestToken("a".repeat(31) + " "), false);
});

// ---- reading the cart ---------------------------------------------------------------------------

test("isBuyable is false for a sold-out line even if it still has a requested quantity", () => {
  assert.equal(isBuyable(line()), true);
  assert.equal(isBuyable(line({ quantity: 0, in_stock: false, requested_quantity: 3 })), false);
  assert.equal(isBuyable(line({ quantity: 0 })), false);
});

test("lineForVariant finds the line of a variant", () => {
  const cart = { items: [line(), line({ id: 13, variant_id: 56 })] };
  assert.equal(lineForVariant(cart, 56)?.id, 13);
  assert.equal(lineForVariant(cart, 1), undefined);
  assert.equal(lineForVariant(null, 55), undefined);
});

test("lineNotices reads the API flags: sold out, quantity adjusted, price changed", () => {
  assert.deepEqual(lineNotices(line()), []);
  assert.deepEqual(lineNotices(line({ quantity: 0, in_stock: false })), [{ kind: "sold_out" }]);
  assert.deepEqual(lineNotices(line({ quantity: 2, requested_quantity: 4, quantity_adjusted: true })), [{ kind: "quantity_adjusted", available: 2, requested: 4 }]);
  const changed = lineNotices(line({ price_changed: true, previous_unit_price: money(100000) }));
  assert.deepEqual(changed, [{ kind: "price_changed", previous: money(100000), current: money(90000) }]);
  // a sold-out line does not also claim "only 0 available"
  assert.deepEqual(lineNotices(line({ quantity: 0, in_stock: false, quantity_adjusted: true, requested_quantity: 3 })), [{ kind: "sold_out" }]);
});

test("notice texts show the previous and the new price from the API, in the shopper's language", () => {
  const n = lineNotices(line({ price_changed: true, previous_unit_price: money(100000) }))[0];
  const en = lineNoticeText(n, "en");
  assert.ok(en.includes("1,000") && en.includes("900"), en);
  assert.ok(lineNoticeText(n, "bn").includes("১,০০০"));
  assert.ok(lineNoticeText({ kind: "quantity_adjusted", available: 2, requested: 4 }, "en").includes("Only 2"));
});

test("removedNoticeText names the item, falls back when the name is unknown", () => {
  const notice = { code: "ITEM_REMOVED", variant_id: 61, name_en: "Phone Case", name_bn: "ফোন কেস", reason: "variant_inactive" };
  assert.ok(removedNoticeText(notice, "en").includes("Phone Case"));
  assert.ok(removedNoticeText(notice, "bn").includes("ফোন কেস"));
  assert.ok(!removedNoticeText({ ...notice, name_en: null, name_bn: null }, "en").includes("null"));
});

test("labels and images prefer the shopper's language and the thumbnail", () => {
  const l = line();
  assert.equal(itemName(l, "bn"), "ওয়্যারলেস ইয়ারবাড");
  assert.equal(itemName({ ...l, name_bn: "" }, "bn"), "Wireless Earbuds");
  assert.equal(itemVariantLabel(l, "en"), "Midnight Black");
  assert.equal(itemVariantLabel({ ...l, variant_label_en: "", variant_label_bn: "" }, "bn"), "");
  assert.equal(cartItemImage(l), "https://x/a_thumb.jpg");
  assert.equal(cartItemImage({ image: null, thumbnail_url: null }), "/placeholder-product.svg");
});

// ---- guest wishlist --------------------------------------------------------------------------------

test("parseLocalWishlist keeps numeric product ids, drops duplicates, mock ids and junk", () => {
  assert.deepEqual(parseLocalWishlist(JSON.stringify(["3", 4, "3", "prod-1", "x"])), ["3", "4"]);
  assert.deepEqual(parseLocalWishlist("not json"), []);
  assert.deepEqual(parseLocalWishlist(JSON.stringify({ a: 1 })), []);
  assert.deepEqual(parseLocalWishlist(null), []);
});
