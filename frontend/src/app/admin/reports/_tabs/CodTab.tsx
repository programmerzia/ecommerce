"use client";

import React from "react";
import { DonutChart } from "@/components/admin/charts";
import { DataTable, type Column } from "@/components/admin/DataTable";
import { Metric, MetricStrip, Widget } from "@/components/admin/reports/parts";
import { formatCount, formatMoneyOrDash, humanize, zoneLabel } from "@/components/admin/reports/format";
import { useReport } from "@/components/admin/reports/useReport";
import { adminReports, type CodFigures } from "@/lib/api";
import { formatBp } from "@/lib/report-range";
import { TabToolbar, type TabProps } from "./shared";

export function CodTab({ range, enabled, canExport, lang }: TabProps) {
  const bn = lang === "bn";
  const state = useReport(() => adminReports.cod(range), [range.from, range.to], enabled);
  const m = (v: Parameters<typeof formatMoneyOrDash>[0]) => formatMoneyOrDash(v, lang);

  const columns = <T extends CodFigures>(first: Column<T>): Column<T>[] => [
    first,
    { key: "ship", header: { en: "Shipments", bn: "শিপমেন্ট" }, align: "right", cell: (r) => formatCount(r.shipments, lang) },
    { key: "del", header: { en: "Delivered", bn: "ডেলিভারি" }, align: "right", cell: (r) => formatCount(r.delivered, lang) },
    { key: "ret", header: { en: "Returned", bn: "ফেরত" }, align: "right", cell: (r) => formatCount(r.returned, lang) },
    { key: "succ", header: { en: "Success", bn: "সফল" }, align: "right", cell: (r) => formatBp(r.success_bp, lang) },
    { key: "rrate", header: { en: "Return rate", bn: "ফেরতের হার" }, align: "right", cell: (r) => formatBp(r.return_bp, lang) },
    { key: "coll", header: { en: "Collected", bn: "সংগ্রহ" }, align: "right", cell: (r) => m(r.cod_collected) },
    { key: "out", header: { en: "Outstanding", bn: "বাকি" }, align: "right", cell: (r) => <span className="font-bold">{m(r.cod_outstanding)}</span> },
    { key: "risk", header: { en: "At risk", bn: "ঝুঁকিতে" }, align: "right", cell: (r) => m(r.cod_at_risk) },
  ];

  return (
    <div className="space-y-4">
      <TabToolbar exportType="cod" range={range} canExport={canExport} />
      <Widget title={{ en: "Cash on delivery", bn: "ক্যাশ অন ডেলিভারি" }} subtitle={{ en: "Parcels booked in the period; rates are over delivered plus returned", bn: "এই সময়ে বুক করা পার্সেল; হার ডেলিভারি ও ফেরতের ভিত্তিতে" }} state={state} height={100} testId="cod-totals">
        {(r) => (
          <MetricStrip columns={6}>
            <Metric label={{ en: "Collected", bn: "সংগ্রহ" }} value={m(r.totals.cod_collected)} />
            <Metric label={{ en: "Settled", bn: "নিষ্পত্তি" }} value={m(r.totals.cod_settled)} />
            <Metric label={{ en: "Outstanding", bn: "বাকি" }} value={m(r.totals.cod_outstanding)} tone={r.totals.cod_outstanding.amount > 0 ? "warning" : undefined} />
            <Metric label={{ en: "Delivery success", bn: "ডেলিভারি সফলতা" }} value={formatBp(r.totals.success_bp, lang)} hint={bn ? `${formatCount(r.totals.delivered, lang)}টি ডেলিভারি` : `${formatCount(r.totals.delivered, lang)} delivered`} />
            <Metric label={{ en: "Return rate", bn: "ফেরতের হার" }} value={formatBp(r.totals.return_bp, lang)} hint={bn ? `${formatCount(r.totals.returned, lang)}টি ফেরত` : `${formatCount(r.totals.returned, lang)} returned`} tone={(r.totals.return_bp ?? 0) > 1500 ? "danger" : undefined} />
            <Metric label={{ en: "At risk", bn: "ঝুঁকিতে" }} value={m(r.totals.cod_at_risk)} hint={bn ? `ফেরত ${m(r.totals.cod_returned)}` : `${m(r.totals.cod_returned)} returned`} />
          </MetricStrip>
        )}
      </Widget>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Widget title={{ en: "Collected vs outstanding", bn: "সংগ্রহ বনাম বাকি" }} state={state} testId="cod-split">
          {(r) => <DonutChart data={[{ label: bn ? "নিষ্পত্তি" : "Settled", value: r.totals.cod_settled.amount }, { label: bn ? "বাকি" : "Outstanding", value: r.totals.cod_outstanding.amount }]} format="money" centerLabel={bn ? "সংগ্রহ" : "collected"} size={132} ariaLabel={bn ? "সংগ্রহ বনাম বাকি" : "Collected vs outstanding"} />}
        </Widget>
        <Widget className="lg:col-span-2" title={{ en: "By courier", bn: "কুরিয়ার অনুযায়ী" }} state={state} height={160} testId="cod-by-courier">
          {(r) => <DataTable columns={columns<CodFigures & { courier: string }>({ key: "courier", header: { en: "Courier", bn: "কুরিয়ার" }, cell: (x) => <span className="font-bold">{humanize(x.courier)}</span> })} rows={r.by_courier} rowKey={(x) => x.courier} emptyTitle={{ en: "No shipments in this period", bn: "এই সময়ে কোনো শিপমেন্ট নেই" }} />}
        </Widget>
      </div>

      <Widget title={{ en: "By delivery zone", bn: "ডেলিভারি জোন অনুযায়ী" }} state={state} height={160} testId="cod-by-zone">
        {(r) => <DataTable columns={columns<CodFigures & { zone: string }>({ key: "zone", header: { en: "Zone", bn: "জোন" }, cell: (x) => <span className="font-bold">{zoneLabel(x.zone, lang)}</span> })} rows={r.by_zone} rowKey={(x) => x.zone} emptyTitle={{ en: "No shipments in this period", bn: "এই সময়ে কোনো শিপমেন্ট নেই" }} />}
      </Widget>
    </div>
  );
}
