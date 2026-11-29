"use client";

import React from "react";
import { DataTable, type Column } from "@/components/admin/DataTable";
import { Metric, MetricStrip, Widget } from "@/components/admin/reports/parts";
import { formatCount, formatMoneyOrDash, humanize, pick } from "@/components/admin/reports/format";
import { useReport } from "@/components/admin/reports/useReport";
import { adminReports, type CouponsReport } from "@/lib/api";
import { TabToolbar, type TabProps } from "./shared";

type Row = CouponsReport["coupons"][number];

export function CouponsTab({ range, enabled, canExport, lang }: TabProps) {
  const bn = lang === "bn";
  const state = useReport(() => adminReports.coupons(range), [range.from, range.to], enabled);
  const m = (v: Parameters<typeof formatMoneyOrDash>[0]) => formatMoneyOrDash(v, lang);

  const columns: Column<Row>[] = [
    { key: "code", header: { en: "Coupon", bn: "কুপন" }, cell: (r) => <><span className="font-mono font-bold">{r.code}</span><span className="block text-[10px] text-slate-400">{pick(r, lang)}</span></> },
    { key: "type", header: { en: "Type", bn: "ধরন" }, cell: (r) => humanize(r.type) },
    { key: "red", header: { en: "Redemptions", bn: "ব্যবহার" }, align: "right", cell: (r) => formatCount(r.redemptions, lang) },
    { key: "rel", header: { en: "Released", bn: "ফিরিয়ে নেওয়া" }, align: "right", cell: (r) => formatCount(r.released, lang) },
    { key: "disc", header: { en: "Discount", bn: "ডিসকাউন্ট" }, align: "right", cell: (r) => <span className="font-bold">{m(r.discount)}</span> },
    { key: "deliv", header: { en: "Delivery discount", bn: "ডেলিভারি ডিসকাউন্ট" }, align: "right", cell: (r) => m(r.delivery_discount) },
  ];

  return (
    <div className="space-y-4">
      <TabToolbar exportType="coupons" range={range} canExport={canExport} />
      <Widget title={{ en: "Coupon totals", bn: "কুপনের মোট" }} subtitle={{ en: "Redemptions made in the period; released ones (order cancelled) are not counted", bn: "এই সময়ের ব্যবহার; বাতিল অর্ডারের কুপন গণনায় নেই" }} state={state} height={80} testId="coupon-totals">
        {(r) => (
          <MetricStrip columns={3}>
            <Metric label={{ en: "Redemptions", bn: "ব্যবহার" }} value={formatCount(r.totals.redemptions, lang)} />
            <Metric label={{ en: "Discount given", bn: "ডিসকাউন্ট" }} value={m(r.totals.discount)} />
            <Metric label={{ en: "Delivery discount", bn: "ডেলিভারি ডিসকাউন্ট" }} value={m(r.totals.delivery_discount)} />
          </MetricStrip>
        )}
      </Widget>
      <Widget title={bn ? "কুপন অনুযায়ী" : "By coupon"} state={state} height={200}>
        {(r) => <DataTable columns={columns} rows={r.coupons} rowKey={(row) => row.code} emptyTitle={{ en: "No coupons used in this period", bn: "এই সময়ে কোনো কুপন ব্যবহার হয়নি" }} />}
      </Widget>
    </div>
  );
}
