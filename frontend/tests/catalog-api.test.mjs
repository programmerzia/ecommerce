import test from "node:test";
import assert from "node:assert/strict";

import {
  parseCatalogQuery,
  toApiQuery,
  toSearchString,
  toggleInList,
  savingsOf,
  hasPriceRange,
  galleryImages,
  defaultVariant,
  selectionOf,
  selectOption,
  isValueOffered,
  isCombinationOffered,
  variantLabel,
  cardToProduct,
  detailToProduct,
  detailVariantToCart,
  STOCK_UNKNOWN_CAP,
  PLACEHOLDER_IMAGE,
} from "../src/lib/api/catalog.ts";
import { describeError, serializeError, settle, isNotFound } from "../src/lib/api/errors.ts";
import { ApiError } from "../src/lib/api/client.ts";

const money = (amount) => ({ amount, currency: "BDT" });

// ---- query <-> URL <-> API ---------------------------------------------------------------------

test("parseCatalogQuery reads the API's own parameter names and drops junk", () => {
  const q = parseCatalogQuery({
    q: "  galaxy ",
    category: "phones",
    brand: "sony, bose,",
    min_price: "100000",
    max_price: "abc",
    on_sale: "1",
    rating: "9",
    sort: "price_asc",
    page: "3",
    "attr[color]": "Red,Blue",
    "attr[bad key!]": "x",
  });
  assert.equal(q.q, "galaxy");
  assert.equal(q.category, "phones");
  assert.deepEqual(q.brands, ["sony", "bose"]);
  assert.equal(q.minPrice, 100000);
  assert.equal(q.maxPrice, undefined);
  assert.equal(q.onSale, true);
  assert.equal(q.rating, undefined, "rating above 5 is dropped");
  assert.equal(q.sort, "price_asc");
  assert.equal(q.page, 3);
  assert.deepEqual(q.attrs, { color: ["Red", "Blue"] });
});

test("an unknown sort is dropped rather than forwarded to the API", () => {
  assert.equal(parseCatalogQuery({ sort: "cheapest" }).sort, undefined);
  assert.equal(parseCatalogQuery({ sort: ["rating", "x"] }).sort, "rating");
});

test("toApiQuery maps filters to the contract's query string", () => {
  const api = toApiQuery(
    parseCatalogQuery({ category: "audio", brand: "sony,bose", max_price: "4500000", in_stock: "1", sort: "rating", "attr[color]": "Black", page: "2" }),
  );
  assert.equal(api.category, "audio");
  assert.equal(api.brand, "sony,bose");
  assert.equal(api.max_price, 4500000);
  assert.equal(api.in_stock, 1);
  assert.equal(api.sort, "rating");
  assert.equal(api["attr[color]"], "Black");
  assert.equal(api.page, 2);
  assert.equal(api.per_page, 20);
  assert.equal(api.on_sale, undefined);
});

test("toSearchString is canonical: round-trips and omits defaults", () => {
  const url = "attr[color]=Red%2CBlue&brand=sony&category=audio&max_price=500000&sort=price_desc&page=2";
  const q = parseCatalogQuery(Object.fromEntries(new URLSearchParams(url)));
  const out = toSearchString(q);
  assert.deepEqual(parseCatalogQuery(Object.fromEntries(new URLSearchParams(out))), q);
  assert.equal(toSearchString({ brands: [], attrs: {}, sort: "popular", page: 1 }), "", "default sort and page 1 are left out");
  assert.equal(toSearchString({ brands: [], attrs: {}, q: "tv" }), "q=tv");
});

test("toggleInList adds and removes", () => {
  assert.deepEqual(toggleInList(["a"], "b"), ["a", "b"]);
  assert.deepEqual(toggleInList(["a", "b"], "a"), ["b"]);
});

// ---- money display helpers ---------------------------------------------------------------------

test("savingsOf subtracts two server prices and is null when there is no saving", () => {
  assert.deepEqual(savingsOf(money(790000), money(649000)), money(141000));
  assert.equal(savingsOf(money(649000), money(649000)), null);
});

test("hasPriceRange is true only when a dearer variant exists", () => {
  assert.equal(hasPriceRange({ selling_price: money(100), max_price: money(200) }), true);
  assert.equal(hasPriceRange({ selling_price: money(100), max_price: money(100) }), false);
});

// ---- the product detail: attribute matrix ------------------------------------------------------

// Colors Black(1) / Red(2), Storage 128(3) / 256(4). Black-128, Black-256, Red-128 exist; Red-256 does not.
// A fourth variant (Red-512 -> value 5) is inactive.
const detail = {
  id: 7,
  slug: "phone",
  name_en: "Phone",
  name_bn: "ফোন",
  description_en: "d",
  description_bn: null,
  short_description_en: null,
  short_description_bn: null,
  is_featured: false,
  brand: { id: 1, slug: "acme", name_en: "Acme", name_bn: "এ্যাকমি" },
  category: { id: 2, slug: "phones", name_en: "Phones", name_bn: "ফোন" },
  min_price: money(1000000),
  max_price: money(1400000),
  rating: { average: 4.5, count: 10 },
  attributes: [
    { id: 10, code: "color", name_en: "Color", name_bn: "রং", display_type: "swatch", values: [
      { id: 1, value_en: "Black", value_bn: "কালো" },
      { id: 2, value_en: "Red", value_bn: "লাল" },
    ] },
    { id: 11, code: "storage", name_en: "Storage", name_bn: "স্টোরেজ", display_type: "text", values: [
      { id: 3, value_en: "128GB", value_bn: "১২৮" },
      { id: 4, value_en: "256GB", value_bn: "২৫৬" },
      { id: 5, value_en: "512GB", value_bn: "৫১২" },
    ] },
  ],
  variants: [
    { id: 100, sku: "B128", regular_price: money(1200000), selling_price: money(1000000), discount_percent: 17, is_default: true, is_active: true, attribute_value_ids: [1, 3], availability: { in_stock: true, quantity: null } },
    { id: 101, sku: "B256", regular_price: money(1500000), selling_price: money(1400000), discount_percent: 7, is_default: false, is_active: true, attribute_value_ids: [1, 4], availability: { in_stock: true, quantity: 2 } },
    { id: 102, sku: "R128", regular_price: money(1200000), selling_price: money(1000000), discount_percent: 17, is_default: false, is_active: true, attribute_value_ids: [2, 3], availability: { in_stock: false, quantity: 0 } },
    { id: 103, sku: "R512", regular_price: money(1200000), selling_price: money(1000000), discount_percent: 0, is_default: false, is_active: false, attribute_value_ids: [2, 5], availability: { in_stock: false, quantity: null } },
  ],
  images: [
    { id: 1, variant_id: null, path: "a", url: "https://x/a.jpg", thumbnail_url: null, alt_en: null, alt_bn: null, sort_order: 1, is_primary: false },
    { id: 2, variant_id: null, path: "b", url: "https://x/b.jpg", thumbnail_url: null, alt_en: null, alt_bn: null, sort_order: 0, is_primary: true },
    { id: 3, variant_id: 102, path: "c", url: "https://x/red.jpg", thumbnail_url: null, alt_en: null, alt_bn: null, sort_order: 0, is_primary: false },
  ],
};

test("defaultVariant is the default live variant; inactive ones never win", () => {
  assert.equal(defaultVariant(detail).id, 100);
  assert.equal(defaultVariant({ variants: [{ ...detail.variants[3] }, detail.variants[1]] }).id, 101);
});

test("selectionOf gives one value per attribute", () => {
  assert.deepEqual(selectionOf(detail, detail.variants[1]), { 10: 1, 11: 4 });
});

test("selectOption picks the exact combination when it exists", () => {
  const next = selectOption(detail, { 10: 1, 11: 3 }, 11, 4);
  assert.equal(next.id, 101);
});

test("selectOption falls back to the closest live variant when the combination is missing", () => {
  // On Black/256GB, choose Red: Red/256GB does not exist, so the closest red variant is Red/128GB
  const next = selectOption(detail, { 10: 1, 11: 4 }, 10, 2);
  assert.equal(next.id, 102);
});

test("a value held only by an inactive variant is not offered at all", () => {
  assert.equal(isValueOffered(detail, 5), false);
  assert.equal(isValueOffered(detail, 4), true);
});

test("isCombinationOffered marks values that do not exist together with the other choice", () => {
  assert.equal(isCombinationOffered(detail, { 10: 2, 11: 3 }, 11, 4), false, "Red + 256GB is not sold");
  assert.equal(isCombinationOffered(detail, { 10: 1, 11: 3 }, 11, 4), true);
});

test("variantLabel joins the variant's attribute values in attribute order, in both languages", () => {
  assert.equal(variantLabel(detail, detail.variants[1]), "Black · 256GB");
  assert.equal(variantLabel(detail, detail.variants[1], "bn"), "কালো · ২৫৬");
});

test("galleryImages puts the variant's own photos first, then the shared set, primary first", () => {
  assert.deepEqual(galleryImages(detail, null), ["https://x/b.jpg", "https://x/a.jpg"]);
  assert.deepEqual(galleryImages(detail, 102), ["https://x/red.jpg", "https://x/b.jpg", "https://x/a.jpg"]);
  assert.deepEqual(galleryImages({ images: [] }, null), [PLACEHOLDER_IMAGE]);
});

// ---- boundary mappers for the mock-era cart ----------------------------------------------------

test("cardToProduct converts poisha to taka once and keeps the priced variant id as a string", () => {
  const card = {
    id: 1, slug: "s", name_en: "N", name_bn: "ন", brand: { slug: "b", name_en: "B", name_bn: "বি" }, category: { slug: "c", name_en: "C", name_bn: "সি" },
    image: null, thumbnail_url: "https://x/t.jpg", variant_id: 55, regular_price: money(790000), selling_price: money(649000), max_price: money(649000),
    discount_percent: 17, in_stock: true, is_featured: true, rating: { average: 4.7, count: 3 }, flash_sale: null,
  };
  const p = cardToProduct(card);
  assert.equal(p.id, "1");
  assert.equal(p.sellingPrice, 6490);
  assert.equal(p.regularPrice, 7900);
  assert.equal(p.variants[0].id, "55");
  assert.equal(p.variants[0].sellingPrice, 6490);
  assert.equal(p.variants[0].stock, STOCK_UNKNOWN_CAP);
  assert.equal(p.images[0], "https://x/t.jpg");
  assert.equal(p.brand, "B");
});

test("cardToProduct keeps paisa exact and marks an out-of-stock card as zero stock", () => {
  const card = { id: 2, slug: "s", name_en: "N", name_bn: "N", brand: null, category: null, image: null, thumbnail_url: null, variant_id: 9,
    regular_price: money(17299900), selling_price: money(17299900), max_price: money(17299900), discount_percent: 0, in_stock: false, is_featured: false, rating: { average: 0, count: 0 }, flash_sale: null };
  const p = cardToProduct(card);
  assert.equal(p.sellingPrice, 172999);
  assert.equal(p.variants[0].stock, 0);
  assert.equal(p.images[0], PLACEHOLDER_IMAGE);
  assert.equal(p.brand, "");
});

test("detailVariantToCart carries id, sku, taka price, label, stock and the variant's own image", () => {
  const v = detailVariantToCart(detail, detail.variants[2]);
  assert.equal(v.id, "102");
  assert.equal(v.sku, "R128");
  assert.equal(v.color, "Red");
  assert.equal(v.storage, "128GB");
  assert.equal(v.label, "Red · 128GB");
  assert.equal(v.sellingPrice, 10000);
  assert.equal(v.stock, 0, "out of stock");
  assert.equal(v.image, "https://x/red.jpg");
  assert.equal(detailVariantToCart(detail, detail.variants[1]).stock, 2, "a known quantity is used as is");
  assert.equal(detailVariantToCart(detail, detail.variants[0]).stock, STOCK_UNKNOWN_CAP, "unknown quantity is capped");
});

test("detailToProduct lists only live variants", () => {
  const p = detailToProduct(detail);
  assert.deepEqual(p.variants.map((v) => v.id), ["100", "101", "102"]);
  assert.equal(p.sellingPrice, 10000);
  assert.equal(p.rating, 4.5);
});

// ---- errors ------------------------------------------------------------------------------------

test("settle returns the serialised ApiError, including the request id, instead of throwing", async () => {
  const result = await settle(Promise.reject(new ApiError("NOT_FOUND", "Resource not found", 404, undefined, "req-1")));
  assert.equal(result.ok, false);
  assert.deepEqual(result.error, { code: "NOT_FOUND", message: "Resource not found", status: 404, requestId: "req-1" });
  assert.equal(isNotFound(result.error), true);
  assert.deepEqual(await settle(Promise.resolve(5)), { ok: true, data: 5 });
});

test("describeError shows the API's message for expected errors and a request id for unexpected ones", () => {
  const expected = describeError(serializeError(new ApiError("VALIDATION_FAILED", "Validation failed", 422, undefined, "r1")));
  assert.equal(expected.unexpected, false);
  assert.equal(expected.message, "Validation failed");

  const server = describeError(serializeError(new ApiError("SERVER_ERROR", "boom", 500, undefined, "r2")));
  assert.equal(server.unexpected, true);
  assert.equal(server.requestId, "r2");
  assert.notEqual(server.message, "boom", "internal messages are not shown");
  assert.equal(server.retryable, true);

  const network = describeError(serializeError(new ApiError("NETWORK_ERROR", "x", 0)), "bn");
  assert.equal(network.unexpected, true);
  assert.match(network.title, /সংযোগ/);

  assert.equal(describeError(new Error("weird")).unexpected, true);
});
