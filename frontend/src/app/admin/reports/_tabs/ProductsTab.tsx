"use client";

import React, { useEffect, useState } from "react";
import { DataTable, type Column } from "@/components/admin/DataTable";
import { Widget } from "@/components/admin/reports/parts";
import { formatCount, formatMoneyOrDash, pick } from "@/components/admin/reports/format";
import { useReport } from "@/components/admin/reports/useReport";
import { adminCatalog, adminReports, type AdminBrand, type AdminCategory, type ProductSalesRow, type ProductSort } from "@/lib/api";
import { formatBp } from "@/lib/report-range";
import Link from "next/link";
import { SelectField, TabToolbar, type TabProps } from "./shared";

export function ProductsTab({ range, params, set, enabled, canExport, lang }: TabProps) {
  const bn = lang === "bn";
  const sort: ProductSort = params.sort === "units" || params.sort === "margin" ? params.sort : "revenue";
  const groupBy = params.group_by === "variant" ? "variant" : "product";
  const categoryId = params.category_id ? Number(params.category_id) : undefined;
  const brandId = params.brand_id ? Number(params.brand_id) : undefined;
  const [categories, setCategories] = useState<AdminCategory[]>([]);
  const [brands, setBrands] = useState<AdminBrand[]>([]);

  useEffect(() => {
    if (!enabled) return;
    adminCatalog.categories().then(setCategories).catch(() => undefined);
    adminCatalog.brands().then(setBrands).catch(() => undefined);
  }, [enabled]);

  const state = useReport(() => adminReports.products(range, { sort, groupBy, categoryId, brandId, limit: 50 }), [range.from, range.to, sort, groupBy, categoryId, brandId], enabled);
  const m = (v: Parameters<typeof formatMoneyOrDash>[0]) => formatMoneyOrDash(v, lang);

  const columns: Column<ProductSalesRow>[] = [
    { key: "rank", header: "#", width: "48px", cell: (_r, i) => formatCount(i + 1, lang) },
    {
      key: "name",
      header: { en: "Product", bn: "প্রোডাক্ট" },
      cell: (r) => (
        <Link href={`/admin/products/${r.product_id}`} className="hover:text-emerald-600 dark:hover:text-emerald-400">
          <span className="font-bold">{pick(r, lang)}</span>
          {r.variant_label_en && <span className="text-slate-500"> ({bn ? r.variant_label_bn || r.variant_label_en : r.variant_label_en})</span>}
          {r.sku && <span className="block font-mono text-[10px] text-slate-400">{r.sku}</span>}
        </Link>
      ),
    },
    { key: "units", header: { en: "Units", bn: "পরিমাণ" }, align: "right", cell: (r) => formatCount(r.units, lang) },
    { key: "revenue", header: { en: "Revenue", bn: "আয়" }, align: "right", cell: (r) => m(r.revenue) },
    { key: "cost", header: { en: "Cost", bn: "খরচ" }, align: "right", cell: (r) => m(r.cost) },
    { key: "margin", header: { en: "Margin", bn: "মার্জিন" }, align: "right", cell: (r) => <>{m(r.gross_margin)} <span className="text-slate-400">({formatBp(r.margin_bp, lang)})</span></> },
    { key: "nocost", header: { en: "No cost", bn: "খরচ নেই" }, align: "right", cell: (r) => (r.units_without_cost > 0 ? <span className="text-amber-600 dark:text-amber-400" title={bn ? "খরচ রেকর্ড নেই, মার্জিন বেশি দেখাতে পারে" : "Cost not recorded, margin may look high"}>{formatCount(r.units_without_cost, lang)}</span> : "-") },
  ];

  return (
    <div className="space-y-4">
      <TabToolbar exportType="products" query={{ sort, group_by: groupBy, category_id: categoryId, brand_id: brandId }} range={range} canExport={canExport}>
        <SelectField label={{ en: "Rank by", bn: "সাজান" }} value={sort} onChange={(v) => set({ sort: v })} options={[{ value: "revenue", label: { en: "Revenue", bn: "আয়" } }, { value: "units", label: { en: "Units", bn: "পরিমাণ" } }, { value: "margin", label: { en: "Margin", bn: "মার্জিন" } }]} />
        <SelectField label={{ en: "Group", bn: "গ্রুপ" }} value={groupBy} onChange={(v) => set({ group_by: v })} options={[{ value: "product", label: { en: "Product", bn: "প্রোডাক্ট" } }, { value: "variant", label: { en: "Variant", bn: "ভ্যারিয়েন্ট" } }]} />
        <SelectField label={{ en: "Category", bn: "ক্যাটাগরি" }} value={params.category_id ?? ""} onChange={(v) => set({ category_id: v })} options={[{ value: "", label: { en: "All categories", bn: "সব ক্যাটাগরি" } }, ...categories.map((c) => ({ value: String(c.id), label: pick(c, lang) }))]} />
        <SelectField label={{ en: "Brand", bn: "ব্র্যান্ড" }} value={params.brand_id ?? ""} onChange={(v) => set({ brand_id: v })} options={[{ value: "", label: { en: "All brands", bn: "সব ব্র্যান্ড" } }, ...brands.map((b) => ({ value: String(b.id), label: pick(b, lang) }))]} />
      </TabToolbar>

      <Widget title={{ en: "Best sellers", bn: "সবচেয়ে বেশি বিক্রি" }} subtitle={{ en: "Revenue is the line total after item discounts; cost is the purchase cost recorded on each order.", bn: "আয় হলো আইটেম ডিসকাউন্টের পর লাইন মোট; খরচ হলো অর্ডারে রেকর্ড করা ক্রয়মূল্য।" }} state={state} height={240}>
        {(r) => <DataTable columns={columns} rows={r.items} rowKey={(row) => `${row.product_id}-${row.variant_id ?? 0}`} emptyTitle={{ en: "No sales in this period", bn: "এই সময়ে কোনো বিক্রি নেই" }} caption={{ en: "Product ranking", bn: "প্রোডাক্ট র‍্যাঙ্কিং" }} />}
      </Widget>

      <Widget title={{ en: "Active products with no sales", bn: "বিক্রি হয়নি এমন সক্রিয় প্রোডাক্ট" }} state={state} height={100} testId="no-sales">
        {(r) =>
          r.no_sales.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400">{bn ? "সব প্রোডাক্টই বিক্রি হয়েছে।" : "Every active product sold at least once."}</p>
          ) : (
            <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-1.5 text-xs">
              {r.no_sales.map((p) => (
                <li key={p.id} className="truncate">
                  <Link href={`/admin/products/${p.id}`} className="text-slate-700 dark:text-slate-300 hover:text-emerald-600 dark:hover:text-emerald-400">{pick(p, lang)}</Link>
                </li>
              ))}
            </ul>
          )
        }
      </Widget>
    </div>
  );
}
