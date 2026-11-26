import test from "node:test";
import assert from "node:assert/strict";

import {
  parseTakaToPoisha,
  poishaToTakaText,
  slugify,
  emptyProductForm,
  productFormToPayload,
  productToForm,
  firstFieldErrors,
  categoryOptionLabel,
} from "../src/lib/api/admin-catalog.ts";
import { adjustDelta } from "../src/lib/api/admin-inventory.ts";

const money = (amount) => ({ amount, currency: "BDT" });

// ---- taka text -> integer poisha ----------------------------------------------------------------

test("parseTakaToPoisha parses the string, never multiplies a float", () => {
  assert.equal(parseTakaToPoisha("1450"), 145000);
  assert.equal(parseTakaToPoisha("1450.5"), 145050);
  assert.equal(parseTakaToPoisha("1450.50"), 145050);
  assert.equal(parseTakaToPoisha("0.07"), 7);
  assert.equal(parseTakaToPoisha(" 1,450 "), 145000);
  assert.equal(parseTakaToPoisha("0"), 0);
});

test("parseTakaToPoisha is exact where float maths is not", () => {
  // 1.15 * 100 === 114.99999999999999 and 4.35 * 100 === 434.99999999999994 in IEEE doubles
  assert.equal(parseTakaToPoisha("1.15"), 115);
  assert.equal(parseTakaToPoisha("4.35"), 435);
  assert.equal(parseTakaToPoisha("17299.90"), 1729990);
  assert.equal(parseTakaToPoisha("1450.10"), 145010);
});

test("parseTakaToPoisha accepts Bangla digits and refuses everything that is not a plain amount", () => {
  assert.equal(parseTakaToPoisha("১৪৫০.৫০"), 145050);
  for (const bad of ["", "  ", "abc", "-5", "1e3", "1.234", "1..2", ".5", "5.", "1 000", "৳100", "NaN", "Infinity"]) {
    assert.equal(parseTakaToPoisha(bad), null, JSON.stringify(bad));
  }
});

test("parseTakaToPoisha refuses amounts above the API ceiling", () => {
  assert.equal(parseTakaToPoisha("9999999999.99"), 999999999999);
  assert.equal(parseTakaToPoisha("10000000000"), null);
  assert.equal(parseTakaToPoisha("99999999999999999999"), null);
});

test("poishaToTakaText is the inverse for what an edit form shows", () => {
  assert.equal(poishaToTakaText(145000), "1450");
  assert.equal(poishaToTakaText(145050), "1450.50");
  assert.equal(poishaToTakaText(7), "0.07");
  assert.equal(poishaToTakaText(0), "0");
  for (const p of [0, 1, 99, 100, 145010, 1729990, 999999999999]) assert.equal(parseTakaToPoisha(poishaToTakaText(p)), p);
});

// ---- form -> payload ----------------------------------------------------------------------------------

const validForm = () => ({
  ...emptyProductForm(),
  slug: "galaxy-s24", nameEn: "Galaxy S24", nameBn: "গ্যালাক্সি এস২৪", categoryId: "2", brandId: "1", status: "active",
  attributeIds: [1],
  variants: [
    { sku: " S24-BLK ", regularPrice: "18500", sellingPrice: "17299.90", purchaseCost: "15000", isDefault: true, isActive: true, options: { 1: 10 } },
    { sku: "S24-GRY", regularPrice: "18500", sellingPrice: "18500", purchaseCost: "", isDefault: false, isActive: true, options: { 1: 11 } },
  ],
});

test("productFormToPayload sends integer poisha, ids and trimmed text", () => {
  const r = productFormToPayload(validForm());
  assert.equal(r.ok, true);
  assert.equal(r.payload.category_id, 2);
  assert.equal(r.payload.brand_id, 1);
  assert.deepEqual(r.payload.variants[0], {
    sku: "S24-BLK", regular_price: 1850000, selling_price: 1729990, purchase_cost: 1500000, is_default: true, is_active: true, attribute_value_ids: [10],
  });
  assert.equal(r.payload.variants[1].purchase_cost, null);
  assert.ok(Object.values(r.payload.variants).every((v) => Number.isInteger(v.regular_price) && Number.isInteger(v.selling_price)));
});

test("productFormToPayload keeps the id of an existing variant so an update does not recreate it", () => {
  const f = validForm();
  f.variants[0].id = 7;
  const r = productFormToPayload(f);
  assert.equal(r.payload.variants[0].id, 7);
  assert.equal("id" in r.payload.variants[1], false);
});

test("productFormToPayload reports errors under the API's field paths", () => {
  const f = validForm();
  f.nameBn = "";
  f.categoryId = "";
  f.variants[0].sellingPrice = "abc";
  f.variants[1].regularPrice = "100";
  f.variants[1].sellingPrice = "200";
  f.variants[1].options = {};
  const r = productFormToPayload(f);
  assert.equal(r.ok, false);
  assert.ok(r.errors.name_bn);
  assert.ok(r.errors.category_id);
  assert.ok(r.errors["variants.0.selling_price"]);
  assert.match(r.errors["variants.1.selling_price"], /above/);
  assert.ok(r.errors["variants.1.attribute_value_ids"]);
});

test("productFormToPayload refuses a slug the API would reject", () => {
  const f = validForm();
  f.slug = "Galaxy S24!";
  assert.ok(productFormToPayload(f).errors.slug);
});

test("productToForm round-trips an API product to the same payload", () => {
  const product = {
    slug: "galaxy-s24", name_en: "Galaxy S24", name_bn: "গ্যালাক্সি", description_en: null, description_bn: "বর্ণনা", status: "draft",
    is_featured: true, cod_allowed: false, brand: { id: 1 }, category: { id: 2 },
    variants: [{
      id: 7, sku: "A", regular_price: money(1850000), selling_price: money(1729990), purchase_cost: money(1500000), is_default: true, is_active: true,
      attributes: [{ attribute_id: 1, value_id: 10 }],
    }],
  };
  const form = productToForm(product);
  assert.deepEqual(form.attributeIds, [1]);
  assert.equal(form.variants[0].sellingPrice, "17299.90");
  const payload = productFormToPayload(form).payload;
  assert.equal(payload.variants[0].selling_price, 1729990);
  assert.equal(payload.variants[0].id, 7);
  assert.equal(payload.is_featured, true);
  assert.equal(payload.cod_allowed, false);
  assert.equal(payload.description_en, null);
});

test("slugify, firstFieldErrors and category labels", () => {
  assert.equal(slugify("  Galaxy S24 Ultra! "), "galaxy-s24-ultra");
  assert.equal(slugify("সনি"), "");
  assert.deepEqual(firstFieldErrors({ "variants.0.sku": ["Taken", "x"], retry_after: 5 }), { "variants.0.sku": "Taken" });
  assert.deepEqual(firstFieldErrors(undefined), {});
  assert.equal(categoryOptionLabel({ name_en: "Phones", depth: 2 }), "— — Phones");
});

// ---- inventory dialog ---------------------------------------------------------------------------------

test("adjustDelta signs the quantity and refuses anything that is not a whole number of units", () => {
  assert.equal(adjustDelta("add", "10"), 10);
  assert.equal(adjustDelta("remove", " 3 "), -3);
  for (const bad of ["0", "-2", "1.5", "", "abc", "1000001"]) assert.equal(adjustDelta("add", bad), null, bad);
});
