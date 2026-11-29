"use client";

import React from "react";
import { DonutChart } from "@/components/admin/charts";
import { DataTable, type Column } from "@/components/admin/DataTable";
import { Widget } from "@/components/admin/reports/parts";
import { formatCount, formatMoneyOrDash, pick } from "@/components/admin/reports/format";
import { useReport } from "@/components/admin/reports/useReport";
import { adminReports, type ShareRow } from "@/lib/api";
import { formatBp } from "@/lib/report-range";
import { TabToolbar, type TabProps } from "./shared";

/** Categories and brands: the same shape, so the same screen. */
export function ShareTab({ kind, range, enabled, canExport, lang }: TabProps & { kind: "categories" | "brands" }) {
  const bn = lang === "bn";
  const state = useReport(() => (kind === "categories" ? adminReports.categories(range) : adminReports.brands(range)), [range.from, range.to, kind], enabled);
  const m = (v: Parameters<typeof formatMoneyOrDash>[0]) => formatMoneyOrDash(v, lang);
  const none = bn ? "ব্র্যান্ড নেই" : "No brand";
  const name = (r: ShareRow) => (r.id === null ? none : pick(r, lang));

  const columns: Column<ShareRow>[] = [
    { key: "name", header: kind === "categories" ? { en: "Category", bn: "ক্যাটাগরি" } : { en: "Brand", bn: "ব্র্যান্ড" }, cell: (r) => <span className="font-bold">{name(r)}</span> },
    { key: "products", header: { en: "Products sold", bn: "বিক্রিত প্রোডাক্ট" }, align: "right", cell: (r) => formatCount(r.products_sold, lang) },
    { key: "units", header: { en: "Units", bn: "পরিমাণ" }, align: "right", cell: (r) => formatCount(r.units, lang) },
    { key: "revenue", header: { en: "Revenue", bn: "আয়" }, align: "right", cell: (r) => m(r.revenue) },
    { key: "cost", header: { en: "Cost", bn: "খরচ" }, align: "right", cell: (r) => m(r.cost) },
    { key: "margin", header: { en: "Margin", bn: "মার্জিন" }, align: "right", cell: (r) => m(r.gross_margin) },
    { key: "share", header: { en: "Share", bn: "অংশ" }, align: "right", cell: (r) => formatBp(r.share_bp, lang) },
  ];

  return (
    <div className="space-y-4">
      <TabToolbar range={range} canExport={canExport} />
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Widget title={{ en: "Share of revenue", bn: "আয়ের অংশ" }} subtitle={{ en: "By the product's primary " + (kind === "categories" ? "category" : "brand"), bn: kind === "categories" ? "প্রোডাক্টের মূল ক্যাটাগরি অনুযায়ী" : "প্রোডাক্টের ব্র্যান্ড অনুযায়ী" }} state={state} height={200} testId="share-donut">
          {(r) => <DonutChart data={r.rows.map((row) => ({ label: name(row), value: row.revenue.amount }))} format="money" centerLabel={bn ? "মোট আয়" : "revenue"} size={150} ariaLabel={bn ? "আয়ের অংশ" : "Share of revenue"} />}
        </Widget>
        <Widget className="lg:col-span-2" title={kind === "categories" ? { en: "By category", bn: "ক্যাটাগরি অনুযায়ী" } : { en: "By brand", bn: "ব্র্যান্ড অনুযায়ী" }} state={state} height={240}>
          {(r) => <DataTable columns={columns} rows={r.rows} rowKey={(row) => row.id ?? "none"} emptyTitle={{ en: "No sales in this period", bn: "এই সময়ে কোনো বিক্রি নেই" }} />}
        </Widget>
      </div>
    </div>
  );
}
