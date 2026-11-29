"use client";

import React from "react";
import Link from "next/link";
import { DataTable, type Column } from "@/components/admin/DataTable";
import { Metric, MetricStrip, Widget } from "@/components/admin/reports/parts";
import { formatCount, formatMoneyOrDash, movementLabel, pick } from "@/components/admin/reports/format";
import { useReport } from "@/components/admin/reports/useReport";
import { adminReports, type StockLine } from "@/lib/api";
import { dayLabel } from "@/lib/report-range";
import { TabToolbar, type TabProps } from "./shared";

type Slow = StockLine & { last_sold_at: string | null; value_at_cost: Parameters<typeof formatMoneyOrDash>[0] };

export function InventoryTab({ range, params, set, enabled, canExport, lang }: TabProps) {
  const bn = lang === "bn";
  const parsed = Number(params.slow_days);
  const slowDays = Number.isInteger(parsed) && parsed >= 1 && parsed <= 365 ? parsed : 30;
  const state = useReport(() => adminReports.inventory(range, slowDays, 50), [range.from, range.to, slowDays], enabled);
  const m = (v: Parameters<typeof formatMoneyOrDash>[0]) => formatMoneyOrDash(v, lang);

  const stockColumns: Column<StockLine>[] = [
    { key: "name", header: { en: "Product", bn: "প্রোডাক্ট" }, cell: (r) => <Link href={`/admin/products/${r.product_id}`} className="hover:text-emerald-600"><span className="font-bold">{pick(r, lang)}</span><span className="block font-mono text-[10px] text-slate-400">{r.sku}</span></Link> },
    { key: "on_hand", header: { en: "On hand", bn: "মজুত" }, align: "right", cell: (r) => formatCount(r.on_hand, lang) },
    { key: "reserved", header: { en: "Reserved", bn: "রিজার্ভ" }, align: "right", cell: (r) => formatCount(r.reserved, lang) },
    { key: "available", header: { en: "Available", bn: "উপলব্ধ" }, align: "right", cell: (r) => <span className="font-bold">{formatCount(r.available, lang)}</span> },
    { key: "threshold", header: { en: "Threshold", bn: "সীমা" }, align: "right", cell: (r) => formatCount(r.low_stock_threshold, lang) },
  ];
  const slowColumns: Column<Slow>[] = [
    stockColumns[0] as Column<Slow>,
    stockColumns[1] as Column<Slow>,
    { key: "value", header: { en: "Value at cost", bn: "ক্রয়মূল্যে মান" }, align: "right", cell: (r) => m(r.value_at_cost) },
    { key: "last", header: { en: "Last sold", bn: "শেষ বিক্রি" }, cell: (r) => (r.last_sold_at ? dayLabel(r.last_sold_at.slice(0, 10), lang) : bn ? "কখনো না" : "Never") },
  ];

  return (
    <div className="space-y-4">
      <TabToolbar exportType="inventory" query={{ slow_days: slowDays }} range={range} canExport={canExport}>
        <label className="text-[11px] font-bold text-slate-500 dark:text-slate-400 space-y-1">
          <span className="block">{bn ? "ধীরগতির সীমা (দিন)" : "Slow mover after (days)"}</span>
          <input type="number" min={1} max={365} defaultValue={slowDays} key={slowDays} onBlur={(e) => { const v = Number(e.target.value); set({ slow_days: Number.isInteger(v) && v >= 1 && v <= 365 && v !== 30 ? String(v) : undefined }); }} onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()} className="block w-24 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs px-2.5 py-2" />
        </label>
      </TabToolbar>

      <Widget title={{ en: "Stock valuation", bn: "স্টকের মূল্যায়ন" }} subtitle={{ en: "Live variants, all locations, today", bn: "লাইভ ভ্যারিয়েন্ট, সব লোকেশন, আজকের হিসাব" }} state={state} height={80} testId="inventory-valuation">
        {(r) => (
          <MetricStrip columns={4}>
            <Metric label={{ en: "Units on hand", bn: "মজুত ইউনিট" }} value={formatCount(r.valuation.units_on_hand, lang)} />
            <Metric label={{ en: "Value at cost", bn: "ক্রয়মূল্যে মান" }} value={m(r.valuation.at_cost)} hint={r.valuation.units_without_cost > 0 ? (bn ? `${formatCount(r.valuation.units_without_cost, lang)} ইউনিটের খরচ নেই` : `${formatCount(r.valuation.units_without_cost, lang)} units without a cost`) : undefined} tone={r.valuation.units_without_cost > 0 ? "warning" : undefined} />
            <Metric label={{ en: "Value at selling price", bn: "বিক্রয়মূল্যে মান" }} value={m(r.valuation.at_selling_price)} />
            <Metric label={{ en: "Out of stock / low", bn: "স্টক শেষ / কম" }} value={`${formatCount(r.out_of_stock.count, lang)} / ${formatCount(r.low_stock.count, lang)}`} tone={r.out_of_stock.count > 0 ? "danger" : undefined} />
          </MetricStrip>
        )}
      </Widget>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <Widget title={{ en: "Low stock", bn: "কম স্টক" }} subtitle={{ en: "At or below the threshold", bn: "সীমার সমান বা নিচে" }} state={state} height={200} testId="inventory-low" action={<Link href="/admin/inventory?tab=low" className="text-xs font-bold text-emerald-600 dark:text-emerald-400 hover:underline print:hidden">{bn ? "সব দেখুন" : "View all"}</Link>}>
          {(r) => <DataTable columns={stockColumns} rows={r.low_stock.items} rowKey={(row) => row.variant_id} emptyTitle={{ en: "Nothing is running low", bn: "কম স্টকে কিছু নেই" }} />}
        </Widget>
        <Widget title={{ en: "Out of stock", bn: "স্টক শেষ" }} state={state} height={200} testId="inventory-out" action={<Link href="/admin/inventory?tab=out" className="text-xs font-bold text-emerald-600 dark:text-emerald-400 hover:underline print:hidden">{bn ? "সব দেখুন" : "View all"}</Link>}>
          {(r) => <DataTable columns={stockColumns} rows={r.out_of_stock.items} rowKey={(row) => row.variant_id} emptyTitle={{ en: "Everything is in stock", bn: "সবকিছু স্টকে আছে" }} />}
        </Widget>
      </div>

      <Widget title={bn ? `ধীরগতির প্রোডাক্ট (${formatCount(slowDays, lang)} দিনে বিক্রি নেই)` : `Slow movers (no sale in ${slowDays} days)`} subtitle={{ en: "Most stock first", bn: "বেশি স্টক আগে" }} state={state} height={200} testId="inventory-slow">
        {(r) => <DataTable columns={slowColumns} rows={r.slow_movers.items} rowKey={(row) => row.variant_id} emptyTitle={{ en: "No slow movers", bn: "ধীরগতির প্রোডাক্ট নেই" }} />}
      </Widget>

      <Widget title={{ en: "Stock movements in the period", bn: "এই সময়ের স্টক মুভমেন্ট" }} state={state} height={120} testId="inventory-movements">
        {(r) => (
          <DataTable
            columns={[
              { key: "type", header: { en: "Type", bn: "ধরন" }, cell: (x: (typeof r.movements)[number]) => movementLabel(x.type, lang) },
              { key: "n", header: { en: "Movements", bn: "মুভমেন্ট" }, align: "right", cell: (x) => formatCount(x.movements, lang) },
              { key: "in", header: { en: "Units in", bn: "ইন" }, align: "right", cell: (x) => formatCount(x.units_in, lang) },
              { key: "out", header: { en: "Units out", bn: "আউট" }, align: "right", cell: (x) => formatCount(x.units_out, lang) },
              { key: "res", header: { en: "Reserved change", bn: "রিজার্ভ পরিবর্তন" }, align: "right", cell: (x) => formatCount(x.reserved_change, lang) },
            ]}
            rows={r.movements}
            rowKey={(x) => x.type}
            emptyTitle={{ en: "No stock movements", bn: "কোনো স্টক মুভমেন্ট নেই" }}
          />
        )}
      </Widget>
    </div>
  );
}
