import test from "node:test";
import assert from "node:assert/strict";

import { ApiError } from "../src/lib/api/client.ts";
import {
  summariseBulk,
  bulkHeadline,
  inventoryImportReport,
  productImportReport,
  canConfirmImport,
  csvCell,
  toCsv,
  printOrdersUrl,
  parsePrintIds,
  MAX_PRINT_ORDERS,
  productImportTemplate,
  PRODUCT_IMPORT_HEADER,
} from "../src/lib/api/bulk.ts";
import { bulkActionsFor, adminShipmentQueryParams } from "../src/lib/api/shipments.ts";
import { adminOrderQueryParams } from "../src/lib/api/orders.ts";
import { checkBulkGenerate, generatedCouponsCsv } from "../src/lib/api/coupons.ts";
import { buildBulkAdjustItems } from "../src/lib/api/admin-inventory.ts";
import {
  checkRoleName,
  classifyRoleError,
  groupPermissions,
  groupState,
  isPermissionLocked,
  orderPermissions,
  roleFailureText,
  toggleGroup,
  togglePermission,
} from "../src/lib/api/admin-roles.ts";
import { sitemapUrls, STATIC_ROUTES } from "../src/lib/api/sitemap.ts";
import { productSeo } from "../src/lib/api/catalog.ts";
import { emptyProductForm, productFormToPayload, productExportQuery, seoCounterState, seoPreview } from "../src/lib/api/admin-catalog.ts";

// ---- bulk results ----------------------------------------------------------------------------

const bulk = (results) => ({ action: "confirm", total: results.length, succeeded: 0, failed: 0, results });

test("summariseBulk counts from the results and labels the failures", () => {
  const summary = summariseBulk(
    bulk([
      { id: "a", success: true, message: "Done" },
      { id: "b", success: false, message: "Cannot confirm", code: "INVALID_STATUS_TRANSITION" },
      { id: "c", success: true, message: "Done" },
    ]),
    (id) => `#ORD-${id}`,
  );
  assert.equal(summary.total, 3);
  assert.equal(summary.succeeded, 2);
  assert.equal(summary.failed, 1);
  assert.equal(summary.outcome, "partial");
  assert.deepEqual(summary.succeededIds, ["a", "c"]);
  assert.deepEqual(summary.failures, [{ id: "b", label: "#ORD-b", message: "Cannot confirm", code: "INVALID_STATUS_TRANSITION" }]);
  assert.equal(bulkHeadline(summary), "2 done, 1 failed");
});

test("summariseBulk outcome: all, none, and an answer without results", () => {
  assert.equal(summariseBulk(bulk([{ id: 1, success: true, message: "" }])).outcome, "all");
  assert.equal(summariseBulk(bulk([{ id: 1, success: false, message: "x" }])).outcome, "none");
  assert.equal(bulkHeadline(summariseBulk(bulk([{ id: 1, success: false, message: "x" }]))), "None of the 1 went through");
  const empty = summariseBulk({});
  assert.equal(empty.total, 0);
  assert.equal(empty.outcome, "all");
});

test("bulkHeadline speaks Bangla", () => {
  const partial = summariseBulk(bulk([{ id: 1, success: true, message: "" }, { id: 2, success: false, message: "x" }]));
  assert.equal(bulkHeadline(partial, "bn"), "১টি সম্পন্ন, ১টি ব্যর্থ".replace(/১/g, "1"));
});

// ---- import reports --------------------------------------------------------------------------

test("inventoryImportReport maps rows and counts, unchanged rows count as ok", () => {
  const report = inventoryImportReport({
    dry_run: true,
    mode: "set",
    total: 4,
    valid: 2,
    unchanged: 1,
    invalid: 1,
    applied: 0,
    rows: [
      { row: 2, sku: "A", quantity: 10, current: 4, new: 10, status: "ok", message: null },
      { row: 3, sku: "B", quantity: 5, current: 5, new: 5, status: "unchanged", message: "No change" },
      { row: 4, sku: "C", quantity: 1, status: "error", message: "Unknown SKU" },
      { row: 5, sku: "D", quantity: 7, current: 0, new: 7, status: "ok" },
    ],
  });
  assert.equal(report.dryRun, true);
  assert.equal(report.validRows, 3);
  assert.equal(report.errorRows, 1);
  assert.equal(report.changing, 2);
  assert.equal(report.rows[0].detail, "4 → 10");
  assert.equal(report.rows[2].detail, "");
  assert.equal(report.rows[2].message, "Unknown SKU");
});

test("productImportReport maps create and update rows", () => {
  const report = productImportReport({
    dry_run: true,
    total: 2,
    valid: 2,
    invalid: 0,
    to_create: 1,
    to_update: 1,
    applied: 0,
    rows: [
      { row: 2, sku: "N1", action: "create", status: "ok" },
      { row: 3, sku: "E1", action: "update", status: "ok" },
    ],
  });
  assert.deepEqual(report.rows.map((r) => r.detail), ["Create", "Update"]);
  assert.equal(report.changing, 2);
  assert.equal(canConfirmImport(report), true);
});

test("an import can only be confirmed after a clean dry run that changes something", () => {
  const base = { dryRun: true, total: 1, validRows: 1, errorRows: 0, applied: 0, rows: [], changing: 1 };
  assert.equal(canConfirmImport(base), true);
  assert.equal(canConfirmImport({ ...base, errorRows: 1 }), false);
  assert.equal(canConfirmImport({ ...base, changing: 0 }), false);
  assert.equal(canConfirmImport({ ...base, dryRun: false }), false);
  assert.equal(canConfirmImport(null), false);
});

// ---- CSV -------------------------------------------------------------------------------------

test("csvCell quotes, escapes and defuses spreadsheet formulas", () => {
  assert.equal(csvCell("plain"), "plain");
  assert.equal(csvCell('a,"b"'), '"a,""b"""');
  assert.equal(csvCell("=SUM(A1)"), "'=SUM(A1)");
  assert.equal(csvCell("-5"), "-5");
  assert.equal(csvCell("-evil"), "'-evil");
  assert.equal(csvCell(null), "");
});

test("toCsv starts with a BOM and uses CRLF; the product template has the importer's header", () => {
  assert.equal(toCsv(["a", "b"], [[1, "x y"]]), "﻿a,b\r\n1,x y\r\n");
  const firstLine = productImportTemplate().replace("﻿", "").split("\r\n")[0];
  assert.equal(firstLine, PRODUCT_IMPORT_HEADER.join(","));
  assert.equal(PRODUCT_IMPORT_HEADER[0], "sku");
});

// ---- printing --------------------------------------------------------------------------------

test("printOrdersUrl drops blanks and duplicates and caps the count; parsePrintIds reads it back", () => {
  assert.equal(printOrdersUrl(["a", "b", "a", ""], "invoice"), "/admin/orders/print?ids=a,b&doc=invoice&size=a4");
  assert.equal(printOrdersUrl(["a"], "packing", "label"), "/admin/orders/print?ids=a&doc=packing&size=label");
  const many = Array.from({ length: MAX_PRINT_ORDERS + 20 }, (_, i) => `o${i}`);
  assert.equal(parsePrintIds(printOrdersUrl(many, "invoice").split("ids=")[1].split("&")[0]).length, MAX_PRINT_ORDERS);
  assert.deepEqual(parsePrintIds(" a, b ,,a"), ["a", "b"]);
  assert.deepEqual(parsePrintIds(null), []);
});

// ---- shipments and orders queries ------------------------------------------------------------

test("bulkActionsFor offers moves legal for at least one selected status", () => {
  assert.deepEqual(bulkActionsFor(["pending"]), ["pickup-requested", "picked-up"]);
  assert.deepEqual(bulkActionsFor(["picked_up"]), ["in-transit", "out-for-delivery"]);
  assert.deepEqual(bulkActionsFor(["delivered", "cancelled"]), []);
  assert.deepEqual(bulkActionsFor(["pending", "in_transit"]), ["pickup-requested", "picked-up", "out-for-delivery"]);
});

test("adminShipmentQueryParams sends only what is set", () => {
  assert.deepEqual(adminShipmentQueryParams({ status: "all", q: " 123 ", codUnsettled: true, sort: "-booked_at", page: 1 }), {
    status: undefined,
    courier: undefined,
    zone: undefined,
    date_from: undefined,
    date_to: undefined,
    q: "123",
    cod_unsettled: 1,
    sort: "-booked_at",
    page: undefined,
    per_page: 20,
  });
});

test("adminOrderQueryParams carries the new filters, totals as poisha", () => {
  const params = adminOrderQueryParams({ districtId: "12", courier: "manual", hasShipment: "0", couponCode: " eid10 ", minTotal: "1,500", maxTotal: "2000.50", sort: "-grand_total" });
  assert.equal(params.district_id, "12");
  assert.equal(params.courier, "manual");
  assert.equal(params.has_shipment, "0");
  assert.equal(params.coupon_code, "EID10");
  assert.equal(params.min_total, 150000);
  assert.equal(params.max_total, 200050);
  assert.equal(params.sort, "-grand_total");
  const empty = adminOrderQueryParams({ minTotal: "abc", hasShipment: "" });
  assert.equal(empty.min_total, undefined);
  assert.equal(empty.has_shipment, undefined);
});

// ---- coupons ---------------------------------------------------------------------------------

test("checkBulkGenerate follows the server's prefix and count rules", () => {
  assert.deepEqual(checkBulkGenerate(" eid ", "50"), { prefix: "EID", count: 50, errors: {} });
  assert.ok(checkBulkGenerate("a", "10").errors.prefix);
  assert.ok(checkBulkGenerate("EID", "501").errors.count);
  assert.ok(checkBulkGenerate("EID", "0").errors.count);
  assert.ok(checkBulkGenerate("EID", "ten").errors.count);
  assert.ok(checkBulkGenerate("bad prefix", "5").errors.prefix);
});

test("generatedCouponsCsv lists the codes", () => {
  const csv = generatedCouponsCsv([{ code: "EID-AAAA1111", name_en: "Eid, 10%", type: "percentage", status: "active" }]);
  assert.equal(csv, '﻿code,name,type,status\r\nEID-AAAA1111,"Eid, 10%",percentage,active\r\n');
});

// ---- inventory -------------------------------------------------------------------------------

test("buildBulkAdjustItems takes signed whole numbers and needs a reason", () => {
  const ok = buildBulkAdjustItems([{ variantId: 1, changeText: "+5" }, { variantId: 2, changeText: "-3" }], " Count ");
  assert.deepEqual(ok.items, [{ variant_id: 1, quantity: 5, reason: "Count" }, { variant_id: 2, quantity: -3, reason: "Count" }]);
  assert.deepEqual(ok.errors, {});
  const bad = buildBulkAdjustItems([{ variantId: 1, changeText: "0" }, { variantId: 2, changeText: "1.5" }, { variantId: 3, changeText: "" }], "");
  assert.deepEqual(Object.keys(bad.errors).sort(), ["1", "2", "3"]);
  assert.ok(bad.reasonError);
  assert.equal(bad.items.length, 0);
});

// ---- roles matrix ----------------------------------------------------------------------------

const groups = [
  { module: "orders", label_en: "Orders", label_bn: "অর্ডার", permissions: [{ name: "orders.view", label_en: "View", label_bn: "দেখা" }, { name: "orders.manage", label_en: "Manage", label_bn: "পরিচালনা" }] },
  { module: "empty", label_en: "Empty", label_bn: "খালি", permissions: [] },
  { module: "catalog", label_en: "Catalog", label_bn: "ক্যাটালগ", permissions: [{ name: "catalog.view", label_en: "View", label_bn: "দেখা" }] },
];
const holds = (...names) => (p) => names.includes(p);

test("groupPermissions drops empty groups and keeps the order", () => {
  assert.deepEqual(groupPermissions(groups).map((g) => g.module), ["orders", "catalog"]);
});

test("a permission is locked only when you do not hold it and the role does not already have it", () => {
  assert.equal(isPermissionLocked("orders.view", holds("orders.view"), []), false);
  assert.equal(isPermissionLocked("orders.manage", holds("orders.view"), []), true);
  assert.equal(isPermissionLocked("orders.manage", holds("orders.view"), ["orders.manage"]), false);
});

test("group select-all skips locked boxes and reports its state", () => {
  const [orders] = groups;
  const locked = (p) => p === "orders.manage";
  assert.equal(groupState(orders, [], locked), "none");
  assert.equal(groupState(orders, ["orders.view"], locked), "all"); // the only unlocked box is on
  assert.deepEqual(toggleGroup(orders, [], locked), ["orders.view"]);
  assert.deepEqual(toggleGroup(orders, ["orders.view", "orders.manage"], locked), ["orders.manage"]);
  assert.equal(groupState(orders, ["orders.view"], () => false), "some");
  assert.deepEqual(toggleGroup(orders, ["x"], () => true), ["x"]);
});

test("togglePermission and orderPermissions", () => {
  assert.deepEqual(togglePermission(["a"], "b"), ["a", "b"]);
  assert.deepEqual(togglePermission(["a", "b"], "a"), ["b"]);
  assert.deepEqual(orderPermissions(["catalog.view", "orders.view", "legacy.x"], groups), ["orders.view", "catalog.view", "legacy.x"]);
});

test("role names: lowercase alphanumeric and dashes, never super-admin", () => {
  assert.deepEqual(checkRoleName(" order-packer "), { ok: true, name: "order-packer" });
  assert.equal(checkRoleName("Order Packer").ok, false);
  assert.equal(checkRoleName("super-admin").ok, false);
  assert.equal(checkRoleName("").ok, false);
});

test("role errors map to plain words", () => {
  assert.equal(classifyRoleError(new ApiError("ROLE_IN_USE", "m", 409)).kind, "in_use");
  assert.equal(classifyRoleError(new ApiError("ROLE_PROTECTED", "m", 409)).kind, "protected");
  const perm = classifyRoleError(new ApiError("FORBIDDEN", "m", 403, { permission: "orders.cancel" }));
  assert.deepEqual(perm, { kind: "forbidden_permission", permission: "orders.cancel" });
  assert.equal(classifyRoleError(new ApiError("FORBIDDEN", "m", 403)).kind, "forbidden");
  assert.equal(classifyRoleError(new Error("x")).kind, "other");
  assert.match(roleFailureText(perm, "en"), /orders\.cancel/);
  assert.equal(roleFailureText({ kind: "other" }, "en"), null);
});

// ---- sitemap ---------------------------------------------------------------------------------

test("sitemapUrls lists static routes, then products, categories, brands and pages", () => {
  const urls = sitemapUrls(
    {
      products: [{ slug: "red shirt", updated_at: "2026-11-01T00:00:00+06:00" }, { slug: "red shirt" }, { slug: "" }],
      categories: [{ slug: "men" }],
      brands: ["acme"],
      pages: [{ slug: "about" }],
    },
    "https://shop.test",
  );
  const list = urls.map((u) => u.url);
  assert.equal(list[0], "https://shop.test");
  assert.ok(list.includes("https://shop.test/products"));
  assert.ok(list.includes("https://shop.test/products/red%20shirt"));
  assert.equal(list.filter((u) => u.includes("red%20shirt")).length, 1); // no duplicates
  assert.ok(list.includes("https://shop.test/products?category=men"));
  assert.ok(list.includes("https://shop.test/products?brand=acme"));
  assert.ok(list.includes("https://shop.test/pages/about"));
  assert.equal(urls.find((u) => u.url.endsWith("/red%20shirt")).lastModified, "2026-11-01T00:00:00+06:00");
});

test("sitemapUrls falls back to the static routes when the API is down", () => {
  const urls = sitemapUrls(null, "https://shop.test");
  assert.equal(urls.length, STATIC_ROUTES.length);
  assert.ok(urls.every((u) => u.url.startsWith("https://shop.test")));
});

// ---- product SEO -----------------------------------------------------------------------------

const product = {
  name_en: "Red shirt",
  name_bn: "লাল শার্ট",
  short_description_en: "Soft cotton",
  short_description_bn: "নরম সুতি",
  meta_title: "Legacy title",
  meta_description: "Legacy description",
};

test("productSeo prefers the language's SEO fields, then the other, then the product's own text", () => {
  assert.deepEqual(productSeo({ ...product, meta_title_en: "EN title", meta_description_en: "EN desc" }, "en"), { title: "EN title", description: "EN desc" });
  assert.equal(productSeo({ ...product, meta_title_bn: "বাংলা শিরোনাম" }, "bn").title, "বাংলা শিরোনাম");
  assert.equal(productSeo({ ...product, meta_title_bn: "" }, "bn").title, "Legacy title");
  assert.deepEqual(productSeo({ ...product, meta_title: null, meta_description: null }, "en"), { title: "Red shirt", description: "Soft cotton" });
  assert.deepEqual(productSeo({ ...product, meta_title: null, meta_description: null }, "bn"), { title: "লাল শার্ট", description: "নরম সুতি" });
  assert.equal(productSeo({ name_en: "X", name_bn: "", short_description_en: null, short_description_bn: null, meta_title: null, meta_description: null }).description, undefined);
});

test("SEO counters and preview", () => {
  assert.equal(seoCounterState(0, 60, 255), "empty");
  assert.equal(seoCounterState(60, 60, 255), "good");
  assert.equal(seoCounterState(61, 60, 255), "long");
  assert.equal(seoCounterState(256, 60, 255), "over");
  const preview = seoPreview({ seoTitle: "", name: "A".repeat(70), seoDescription: "  ", fallbackDescription: "Short text" });
  assert.equal(preview.title.length, 60);
  assert.ok(preview.title.endsWith("…"));
  assert.equal(preview.description, "Short text");
  assert.equal(seoPreview({ seoTitle: "Own", name: "N", seoDescription: "D", fallbackDescription: "F" }).title, "Own");
});

test("the product form sends the four SEO fields, null when empty, and rejects over-long ones", () => {
  const form = { ...emptyProductForm(), slug: "red", nameEn: "Red", nameBn: "লাল", categoryId: "3", metaTitleEn: " Buy red ", variants: [{ sku: "R1", regularPrice: "100", sellingPrice: "90", purchaseCost: "", isDefault: true, isActive: true, options: {} }] };
  const ok = productFormToPayload(form);
  assert.equal(ok.ok, true);
  assert.equal(ok.payload.meta_title_en, "Buy red");
  assert.equal(ok.payload.meta_title_bn, null);
  assert.equal(ok.payload.meta_description_en, null);
  const long = productFormToPayload({ ...form, metaDescriptionBn: "x".repeat(501) });
  assert.equal(long.ok, false);
  assert.ok(long.errors.meta_description_bn);
});

test("productExportQuery carries the list filters, prices as poisha", () => {
  assert.deepEqual(productExportQuery({ q: " shirt ", stock: "low", minPrice: "100", maxPrice: "", featured: true, sort: "-min_price" }), {
    q: "shirt",
    status: undefined,
    category_id: undefined,
    brand_id: undefined,
    stock: "low",
    min_price: 10000,
    max_price: undefined,
    featured: 1,
    sort: "-min_price",
  });
});
