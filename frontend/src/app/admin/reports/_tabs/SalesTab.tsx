"use client";

import React from "react";
import { BarChart, LineChart } from "@/components/admin/charts";
import { DataTable, type Column } from "@/components/admin/DataTable";
import { Metric, MetricStrip, Widget } from "@/components/admin/reports/parts";
import { formatCount, formatMoneyOrDash } from "@/components/admin/reports/format";
import { useReport } from "@/components/admin/reports/useReport";
import { adminReports, type SalesReport } from "@/lib/api";
import { bucketLabel, chooseGroup, type ReportGroup } from "@/lib/report-range";
import { SelectField, TabToolbar, type TabProps } from "./shared";

type Row = SalesReport["series"][number];

export function SalesTab({ range, params, set, enabled, canExport, lang }: TabProps) {
  const bn = lang === "bn";
  const group: ReportGroup = params.group === "week" || params.group === "month" || params.group === "day" ? params.group : chooseGroup(range);
  const state = useReport(() => adminReports.sales(range, group), [range.from, range.to, group], enabled);
  const m = (v: Parameters<typeof formatMoneyOrDash>[0]) => formatMoneyOrDash(v, lang);

  const columns: Column<Row>[] = [
    { key: "date", header: { en: "Period", bn: "সময়" }, cell: (r) => bucketLabel(r.date, group, lang) },
    { key: "orders", header: { en: "Orders", bn: "অর্ডার" }, align: "right", cell: (r) => formatCount(r.orders, lang) },
    { key: "gross", header: { en: "Gross", bn: "মোট" }, align: "right", cell: (r) => m(r.gross_sales) },
    { key: "disc", header: { en: "Discounts", bn: "ডিসকাউন্ট" }, align: "right", cell: (r) => m(r.discounts) },
    { key: "ref", header: { en: "Refunds", bn: "রিফান্ড" }, align: "right", cell: (r) => m(r.refunds) },
    { key: "net", header: { en: "Net sales", bn: "নিট বিক্রয়" }, align: "right", cell: (r) => <span className="font-bold">{m(r.net_sales)}</span> },
    { key: "aov", header: { en: "Avg order", bn: "গড় অর্ডার" }, align: "right", cell: (r) => m(r.average_order_value) },
    { key: "canc", header: { en: "Cancelled", bn: "বাতিল" }, align: "right", cell: (r) => formatCount(r.cancelled_orders, lang) },
  ];

  return (
    <div className="space-y-4">
      <TabToolbar exportType="sales" query={{ group }} range={range} canExport={canExport}>
        <SelectField
          label={{ en: "Group by", bn: "গ্রুপ" }}
          value={group}
          onChange={(v) => set({ group: v })}
          options={[
            { value: "day", label: { en: "Day", bn: "দিন" } },
            { value: "week", label: { en: "Week", bn: "সপ্তাহ" } },
            { value: "month", label: { en: "Month", bn: "মাস" } },
          ]}
        />
      </TabToolbar>

      <Widget title={{ en: "Totals", bn: "মোট" }} state={state} height={80} testId="sales-totals">
        {(r) => (
          <MetricStrip columns={4}>
            <Metric label={{ en: "Gross sales", bn: "মোট বিক্রয়" }} value={m(r.totals.gross_sales)} />
            <Metric label={{ en: "Discounts", bn: "ডিসকাউন্ট" }} value={m(r.totals.discounts)} />
            <Metric label={{ en: "Delivery charges", bn: "ডেলিভারি চার্জ" }} value={m(r.totals.delivery_charges)} />
            <Metric label={{ en: "Tax", bn: "কর" }} value={m(r.totals.tax)} />
            <Metric label={{ en: "Net sales", bn: "নিট বিক্রয়" }} value={m(r.totals.net_sales)} hint={bn ? `${formatCount(r.totals.orders, lang)}টি অর্ডার` : `${formatCount(r.totals.orders, lang)} orders`} />
            <Metric label={{ en: "Refunds", bn: "রিফান্ড" }} value={m(r.totals.refunds)} hint={bn ? `${formatCount(r.totals.refund_count, lang)}টি রিফান্ড` : `${formatCount(r.totals.refund_count, lang)} refunds`} tone={r.totals.refund_count > 0 ? "warning" : undefined} />
            <Metric label={{ en: "Cancelled orders", bn: "বাতিল অর্ডার" }} value={formatCount(r.totals.cancelled_orders, lang)} tone={r.totals.cancelled_orders > 0 ? "warning" : undefined} />
            <Metric label={{ en: "Average order", bn: "গড় অর্ডার" }} value={m(r.totals.average_order_value)} />
          </MetricStrip>
        )}
      </Widget>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Widget title={{ en: "Net sales", bn: "নিট বিক্রয়" }} state={state} height={220} testId="sales-net-chart">
          {(r) => <LineChart series={[{ name: bn ? "নিট বিক্রয়" : "Net sales", data: r.series.map((p) => ({ label: bucketLabel(p.date, group, lang), value: p.net_sales.amount })) }]} format="money" ariaLabel={bn ? "নিট বিক্রয়" : "Net sales"} />}
        </Widget>
        <Widget title={{ en: "Orders", bn: "অর্ডার" }} state={state} height={220} testId="sales-orders-chart">
          {(r) => <BarChart data={r.series.map((p) => ({ label: bucketLabel(p.date, group, lang), value: p.orders }))} colorClass="text-blue-500" ariaLabel={bn ? "অর্ডার" : "Orders"} />}
        </Widget>
      </div>

      <Widget title={{ en: "Series", bn: "সিরিজ" }} state={state} height={200}>
        {(r) => <DataTable columns={columns} rows={[...r.series].reverse()} rowKey={(row) => row.date} caption={{ en: "Sales by period", bn: "সময় অনুযায়ী বিক্রয়" }} />}
      </Widget>
    </div>
  );
}
