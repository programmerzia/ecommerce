import test from "node:test";
import assert from "node:assert/strict";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { DataTable } from "../src/components/admin/DataTable.tsx";
import { nextSort, sortDirection, toggleAll, toggleKey, selectionState } from "../src/components/admin/table-logic.ts";
import { LineChart } from "../src/components/admin/charts/LineChart.tsx";
import { BarChart } from "../src/components/admin/charts/BarChart.tsx";
import { DonutChart } from "../src/components/admin/charts/DonutChart.tsx";
import { Sparkline } from "../src/components/admin/charts/Sparkline.tsx";
import { niceMax, compact, donutSegments, formatChartValue, linePath, nearestIndex } from "../src/components/admin/charts/geometry.ts";
import { activeFilterChips } from "../src/components/admin/FilterBar.tsx";
import { badgeTone } from "../src/components/admin/StatusBadge.tsx";

const h = React.createElement;
const html = (node) => renderToStaticMarkup(node);

const columns = [
  { key: "name", header: "Name", cell: (r) => r.name, sortKey: "name" },
  { key: "qty", header: { en: "Qty", bn: "পরিমাণ" }, cell: (r) => r.qty, align: "right" },
];
const rows = [
  { id: 1, name: "Alpha", qty: 3 },
  { id: 2, name: "Beta", qty: 5 },
];

// ---- sorting and selection rules ---------------------------------------------------------------

test("nextSort cycles ascending, descending, unsorted and restarts on another column", () => {
  assert.equal(nextSort("", "name"), "name");
  assert.equal(nextSort("name", "name"), "-name");
  assert.equal(nextSort("-name", "name"), "");
  assert.equal(nextSort("-price", "name"), "name");
  assert.equal(sortDirection("-name", "name"), "desc");
  assert.equal(sortDirection("name", "price"), "none");
});

test("selection helpers toggle one row and select all rows of the page", () => {
  assert.deepEqual(toggleKey([1], 2), [1, 2]);
  assert.deepEqual(toggleKey([1, 2], 1), [2]);
  assert.deepEqual(toggleAll([9], [1, 2]), [9, 1, 2]);
  assert.deepEqual(toggleAll([9, 1, 2], [1, 2]), [9]);
  assert.equal(selectionState([1], [1, 2]), "some");
  assert.equal(selectionState([1, 2], [1, 2]), "all");
  assert.equal(selectionState([], [1, 2]), "none");
});

// ---- DataTable markup --------------------------------------------------------------------------

test("DataTable renders rows, headers and the sort state", () => {
  const out = html(h(DataTable, { columns, rows, rowKey: (r) => r.id, sort: "-name", onSortChange: () => {} }));
  assert.match(out, /Alpha/);
  assert.match(out, /Beta/);
  assert.match(out, /aria-sort="descending"/);
  assert.match(out, /data-sort-key="name"/);
  assert.doesNotMatch(out, /data-sort-key="qty"/);
});

test("DataTable shows the empty state, and skeleton rows while loading with nothing yet", () => {
  const empty = html(h(DataTable, { columns, rows: [], rowKey: (r) => r.id, emptyTitle: "No orders" }));
  assert.match(empty, /No orders/);
  const loading = html(h(DataTable, { columns, rows: [], rowKey: (r) => r.id, loading: true, skeletonRows: 3 }));
  assert.equal((loading.match(/data-testid="skeleton-row"/g) ?? []).length, 3);
  assert.doesNotMatch(loading, /No orders|Nothing to show/);
});

test("DataTable with selection shows the checkboxes, the count and the bulk bar", () => {
  const out = html(
    h(DataTable, { columns, rows, rowKey: (r) => r.id, selectable: true, selected: [2], onSelectionChange: () => {}, bulkActions: (sel) => h("b", null, `bulk:${sel.map((r) => r.name).join()}`) }),
  );
  assert.equal((out.match(/type="checkbox"/g) ?? []).length, 3);
  assert.match(out, /1 selected/);
  assert.match(out, /bulk:Beta/);
  const none = html(h(DataTable, { columns, rows, rowKey: (r) => r.id, selectable: true, selected: [], onSelectionChange: () => {} }));
  assert.doesNotMatch(none, /bulk-bar/);
});

// ---- FilterBar chips, StatusBadge ----------------------------------------------------------------

test("activeFilterChips lists only what is set", () => {
  const props = {
    values: { q: "ali", status: "paid", from: "2026-01-01", to: "" },
    search: {},
    selects: [{ key: "status", label: "Status", options: [{ value: "paid", label: "Paid" }] }],
    dateRange: { fromKey: "from", toKey: "to" },
  };
  const chips = activeFilterChips(props);
  assert.deepEqual(chips.map((c) => c.label), ['"ali"', "Status: Paid", "2026-01-01 → …"]);
  assert.equal(activeFilterChips({ ...props, values: {} }).length, 0);
});

test("badgeTone maps order, payment and shipment states and falls back to neutral", () => {
  assert.equal(badgeTone("completed", "order"), "success");
  assert.equal(badgeTone("paid", "payment"), "success");
  assert.equal(badgeTone("delivery_failed", "shipment"), "danger");
  assert.equal(badgeTone("Delivered", "display"), "success");
  assert.equal(badgeTone("active"), "success");
  assert.equal(badgeTone("something_new"), "neutral");
});

// ---- charts ------------------------------------------------------------------------------------

const points = [
  { label: "Mon", value: 120000 },
  { label: "Tue", value: 340000 },
  { label: "Wed", value: 90000 },
];

test("chart geometry is tidy and safe on empty input", () => {
  assert.equal(niceMax(0), 1);
  assert.equal(niceMax(87), 100);
  assert.equal(niceMax(340000), 500000);
  assert.equal(compact(1200), "1.2k");
  assert.equal(linePath([], []), "");
  assert.equal(nearestIndex([0, 10, 20], 12), 1);
  assert.equal(nearestIndex([], 5), -1);
  assert.equal(formatChartValue(145000, "money"), "৳ 1,450");
  assert.equal(donutSegments([{ label: "a", value: 0 }, { label: "b", value: 0 }]).length, 0);
  assert.equal(donutSegments([{ label: "a", value: 1 }, { label: "b", value: 3 }])[1].share, 0.75);
});

test("LineChart renders a path, BDT tooltip data and an accessible table", () => {
  const out = html(h(LineChart, { series: [{ name: "Sales", data: points }], format: "money" }));
  assert.match(out, /<svg/);
  assert.match(out, /role="img"/);
  assert.match(out, /<path d="M/);
  assert.match(out, /৳ 3,400/);
  assert.match(out, /<table class="sr-only">/);
});

test("BarChart renders one bar per point and DonutChart a legend", () => {
  const bars = html(h(BarChart, { data: points, format: "number" }));
  assert.equal((bars.match(/<rect /g) ?? []).length, 3);
  const donut = html(h(DonutChart, { data: [{ label: "COD", value: 7 }, { label: "bKash", value: 3 }], centerLabel: "Orders" }));
  assert.match(donut, /COD/);
  assert.match(donut, /bKash/);
  assert.match(donut, /10/);
});

test("charts show a no-data message instead of an empty plot", () => {
  assert.match(html(h(LineChart, { series: [{ name: "Sales", data: [] }] })), /No data yet/);
  assert.match(html(h(LineChart, { series: [] })), /No data yet/);
  assert.match(html(h(BarChart, { data: [] })), /No data yet/);
  assert.match(html(h(DonutChart, { data: [] })), /No data yet/);
  assert.match(html(h(DonutChart, { data: [{ label: "a", value: 0 }] })), /No data yet/);
  assert.equal(html(h(Sparkline, { values: [1] })), "");
  assert.match(html(h(Sparkline, { values: [1, 4, 2] })), /aria-label="Trend: from 1 to 2, peak 4"/);
});

// ---- categories, audit log and navigation helpers ----------------------------------------------

import { buildCategoryTree, reorderSiblings, reorderByDrop, categoryPayload, emptyCategoryForm } from "../src/lib/api/admin-taxonomy.ts";
import { diffValues, describeAuditValue, filterAuditPage, shortType } from "../src/lib/api/admin-system.ts";
import { findNavItem, NAV_SECTIONS } from "../src/components/admin/nav.ts";

const cat = (id, parent_id, sort_order) => ({ id, parent_id, sort_order, slug: `c${id}`, name_en: `C${id}`, name_bn: `C${id}`, is_active: true, depth: parent_id ? 1 : 0 });

test("buildCategoryTree nests children and orders siblings by sort_order", () => {
  const tree = buildCategoryTree([cat(1, null, 1), cat(2, null, 0), cat(3, 1, 0), cat(4, 99, 0)]);
  assert.deepEqual(tree.map((n) => n.id), [2, 4, 1]); // 4's parent is not in the list: it becomes a root
  assert.deepEqual(tree.find((n) => n.id === 1).children.map((n) => n.id), [3]);
});

test("reorder helpers renumber siblings from zero", () => {
  const sibs = [{ id: 10 }, { id: 11 }, { id: 12 }];
  assert.deepEqual(reorderSiblings(sibs, 11, "up"), [{ id: 11, sort_order: 0 }, { id: 10, sort_order: 1 }, { id: 12, sort_order: 2 }]);
  assert.equal(reorderSiblings(sibs, 10, "up"), null);
  assert.equal(reorderSiblings(sibs, 12, "down"), null);
  assert.deepEqual(reorderByDrop(sibs, 10, 12).map((r) => r.id), [11, 12, 10]);
  assert.equal(reorderByDrop(sibs, 10, 10), null);
});

test("categoryPayload sends a new picture path, null for a removed one and nothing when untouched", () => {
  const form = { ...emptyCategoryForm(), slug: "phones", nameEn: "Phones", nameBn: "ফোন" };
  assert.equal("image_path" in categoryPayload(form), false);
  assert.equal(categoryPayload({ ...form, imagePath: "categories/a.jpg" }).image_path, "categories/a.jpg");
  assert.equal(categoryPayload({ ...form, removeImage: true }).image_path, null);
  assert.equal(categoryPayload({ ...form, parentId: "7" }).parent_id, 7);
  assert.equal(categoryPayload(form).parent_id, null);
});

test("diffValues marks added, removed, changed and unchanged fields", () => {
  const rows = diffValues({ base_fee: 6000, cod: true, gone: 1 }, { base_fee: 12000, cod: true, fresh: "x" });
  const kind = Object.fromEntries(rows.map((r) => [r.field, r.kind]));
  assert.deepEqual(kind, { base_fee: "changed", cod: "same", gone: "removed", fresh: "added" });
  assert.deepEqual(diffValues(null, null), []);
});

test("audit values read well and a page narrows by actor and date", () => {
  assert.equal(describeAuditValue({ amount: 145000, currency: "BDT" }), "৳ 1,450");
  assert.equal(describeAuditValue(null), "—");
  assert.equal(describeAuditValue({ a: 1 }), '{"a":1}');
  assert.equal(shortType("App\\Modules\\Identity\\Models\\Staff"), "Staff");
  const entries = [
    { id: 1, actor_type: "staff", actor_id: 3, subject_type: "order", subject_id: 9, created_at: "2026-11-02T10:00:00Z" },
    { id: 2, actor_type: "staff", actor_id: 4, subject_type: "product", subject_id: 1, created_at: "2026-11-20T10:00:00Z" },
  ];
  assert.deepEqual(filterAuditPage(entries, { actor: "3" }).map((e) => e.id), [1]);
  assert.deepEqual(filterAuditPage(entries, { from: "2026-11-10" }).map((e) => e.id), [2]);
  assert.deepEqual(filterAuditPage(entries, { subject: "product", to: "2026-11-30" }).map((e) => e.id), [2]);
});

test("the sidebar finds the section of a detail page and every planned page is not linked yet", () => {
  assert.equal(findNavItem("/admin/orders/01ABC")?.item.href, "/admin/orders");
  assert.equal(findNavItem("/admin/products/new")?.section.id, "catalog");
  assert.equal(findNavItem("/admin")?.item.href, "/admin");
  assert.equal(findNavItem("/admin/nowhere"), null);
});

test("every nav entry points to a page that exists", async () => {
  const { existsSync } = await import("node:fs");
  const { join } = await import("node:path");
  for (const section of NAV_SECTIONS) {
    for (const item of section.items) {
      const page = join(import.meta.dirname, "../src/app", item.href, "page.tsx");
      assert.ok(existsSync(page), `${item.href} has no page.tsx`);
    }
  }
});
