"use client";

import React from "react";
import Link from "next/link";
import { DonutChart } from "@/components/admin/charts";
import { DataTable, type Column } from "@/components/admin/DataTable";
import { Metric, MetricStrip, Widget } from "@/components/admin/reports/parts";
import { formatCount, formatMoneyOrDash } from "@/components/admin/reports/format";
import { useReport } from "@/components/admin/reports/useReport";
import { adminReports, localPhone, type CustomersReport } from "@/lib/api";
import { dayLabel, formatBp } from "@/lib/report-range";
import { TabToolbar, type TabProps } from "./shared";

type Row = CustomersReport["top_customers"][number];

export function CustomersTab({ range, enabled, canExport, lang }: TabProps) {
  const bn = lang === "bn";
  const state = useReport(() => adminReports.customers(range, 20), [range.from, range.to], enabled);
  const m = (v: Parameters<typeof formatMoneyOrDash>[0]) => formatMoneyOrDash(v, lang);

  const columns: Column<Row>[] = [
    { key: "rank", header: "#", width: "48px", cell: (_r, i) => formatCount(i + 1, lang) },
    {
      key: "name",
      header: { en: "Customer", bn: "কাস্টমার" },
      cell: (r) => (
        <Link href={r.customer_id ? `/admin/customers/${r.customer_id}` : `/admin/customers?q=${encodeURIComponent(r.phone)}`} className="hover:text-emerald-600 dark:hover:text-emerald-400">
          <span className="font-bold">{r.name || localPhone(r.phone)}</span>
          <span className="block font-mono text-[10px] text-slate-400">{localPhone(r.phone)}</span>
        </Link>
      ),
    },
    { key: "kind", header: { en: "Type", bn: "ধরন" }, cell: (r) => [r.is_guest ? (bn ? "গেস্ট" : "Guest") : bn ? "নিবন্ধিত" : "Registered", r.is_new ? (bn ? "নতুন" : "new") : ""].filter(Boolean).join(", ") },
    { key: "orders", header: { en: "Orders", bn: "অর্ডার" }, align: "right", cell: (r) => formatCount(r.orders, lang) },
    { key: "spend", header: { en: "Spend", bn: "ব্যয়" }, align: "right", cell: (r) => <span className="font-bold">{m(r.spend)}</span> },
    { key: "aov", header: { en: "Avg order", bn: "গড় অর্ডার" }, align: "right", cell: (r) => m(r.average_order_value) },
    { key: "last", header: { en: "Last order", bn: "শেষ অর্ডার" }, cell: (r) => (r.last_order_at ? dayLabel(r.last_order_at.slice(0, 10), lang) : "-") },
  ];

  return (
    <div className="space-y-4">
      <TabToolbar exportType="customers" range={range} canExport={canExport} />
      <Widget title={{ en: "Customers in the period", bn: "এই সময়ের কাস্টমার" }} state={state} height={80}>
        {(r) => (
          <MetricStrip columns={4}>
            <Metric label={{ en: "Customers", bn: "কাস্টমার" }} value={formatCount(r.customers, lang)} hint={bn ? `${formatCount(r.orders, lang)}টি অর্ডার` : `${formatCount(r.orders, lang)} orders`} />
            <Metric label={{ en: "Orders per customer", bn: "কাস্টমার প্রতি অর্ডার" }} value={formatCount(Number(r.orders_per_customer), lang)} />
            <Metric label={{ en: "Registrations", bn: "নিবন্ধন" }} value={formatCount(r.registrations, lang)} />
            <Metric label={{ en: "Guest orders", bn: "গেস্ট অর্ডার" }} value={formatCount(r.guest_orders, lang)} hint={formatBp(r.guest_share_bp, lang)} />
          </MetricStrip>
        )}
      </Widget>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Widget title={{ en: "New vs returning", bn: "নতুন বনাম পুরোনো" }} subtitle={{ en: "A customer is a phone number; new means the first order ever falls in the period.", bn: "ফোন নম্বরই কাস্টমার; নতুন মানে প্রথম অর্ডার এই সময়ে।" }} state={state} height={160} testId="new-vs-returning">
          {(r) => (
            <div className="space-y-2">
              <DonutChart data={[{ label: bn ? "নতুন" : "New", value: r.new_customers }, { label: bn ? "পুরোনো" : "Returning", value: r.returning_customers }]} centerLabel={bn ? "কাস্টমার" : "customers"} size={132} ariaLabel={bn ? "নতুন বনাম পুরোনো" : "New vs returning"} />
              <p className="text-xs text-slate-500 dark:text-slate-400">{bn ? `নতুন কাস্টমারের অংশ ${formatBp(r.new_share_bp, lang)}` : `New customers are ${formatBp(r.new_share_bp, lang)} of the total.`}</p>
            </div>
          )}
        </Widget>
        <Widget title={{ en: "Guest vs registered orders", bn: "গেস্ট বনাম নিবন্ধিত অর্ডার" }} state={state} height={160} testId="guest-share">
          {(r) => <DonutChart data={[{ label: bn ? "গেস্ট" : "Guest", value: r.guest_orders }, { label: bn ? "নিবন্ধিত" : "Registered", value: Math.max(0, r.orders - r.guest_orders) }]} centerLabel={bn ? "অর্ডার" : "orders"} size={132} ariaLabel={bn ? "গেস্ট বনাম নিবন্ধিত" : "Guest vs registered"} />}
        </Widget>
      </div>
      <Widget title={{ en: "Top customers", bn: "সেরা কাস্টমার" }} subtitle={{ en: "By spend in the period", bn: "এই সময়ের ব্যয় অনুযায়ী" }} state={state} height={240}>
        {(r) => <DataTable columns={columns} rows={r.top_customers} rowKey={(row) => row.phone} emptyTitle={{ en: "No orders in this period", bn: "এই সময়ে কোনো অর্ডার নেই" }} />}
      </Widget>
    </div>
  );
}
