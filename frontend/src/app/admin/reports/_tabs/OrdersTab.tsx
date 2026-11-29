"use client";

import React from "react";
import { DonutChart, RankBars } from "@/components/admin/charts";
import { Widget } from "@/components/admin/reports/parts";
import { formatCount, formatDuration, formatMoneyOrDash, humanize, orderStatusLabel, pick, zoneLabel } from "@/components/admin/reports/format";
import { useReport } from "@/components/admin/reports/useReport";
import { adminReports, paymentMethodLabel, type OrdersReport } from "@/lib/api";
import { TabToolbar, type TabProps } from "./shared";

export function OrdersTab({ range, enabled, canExport, lang }: TabProps) {
  const bn = lang === "bn";
  const state = useReport(() => adminReports.orders(range), [range.from, range.to], enabled);
  const m = (v: Parameters<typeof formatMoneyOrDash>[0]) => formatMoneyOrDash(v, lang);

  return (
    <div className="space-y-4">
      <TabToolbar exportType="orders" range={range} canExport={canExport} />
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Widget title={{ en: "By status", bn: "স্ট্যাটাস অনুযায়ী" }} state={state} testId="orders-by-status">
          {(r) => <DonutChart data={Object.entries(r.by_status).map(([s, c]) => ({ label: orderStatusLabel(s, lang), value: c }))} centerLabel={bn ? "অর্ডার" : "orders"} size={132} ariaLabel={bn ? "স্ট্যাটাস অনুযায়ী অর্ডার" : "Orders by status"} />}
        </Widget>
        <Widget title={{ en: "By payment method", bn: "পেমেন্ট পদ্ধতি অনুযায়ী" }} state={state} testId="orders-by-payment">
          {(r) => (
            <div className="space-y-3">
              <DonutChart data={r.by_payment_method.map((p) => ({ label: paymentMethodLabel(p.method, lang), value: p.orders }))} centerLabel={bn ? "অর্ডার" : "orders"} size={132} ariaLabel={bn ? "পেমেন্ট পদ্ধতি" : "Payment methods"} />
              <ul className="text-xs space-y-1">
                {r.by_payment_method.map((p) => (
                  <li key={p.method} className="flex justify-between"><span className="text-slate-600 dark:text-slate-400">{paymentMethodLabel(p.method, lang)}</span><span className="font-mono font-bold">{m(p.revenue)}</span></li>
                ))}
              </ul>
            </div>
          )}
        </Widget>
        <Widget title={{ en: "By delivery zone", bn: "ডেলিভারি জোন অনুযায়ী" }} state={state} testId="orders-by-zone">
          {(r) => (
            <div className="space-y-3">
              <DonutChart data={r.by_zone.map((z) => ({ label: zoneLabel(z.code, lang), value: z.orders }))} centerLabel={bn ? "অর্ডার" : "orders"} size={132} ariaLabel={bn ? "জোন অনুযায়ী অর্ডার" : "Orders by zone"} />
              <ul className="text-xs space-y-1">
                {r.by_zone.map((z) => (
                  <li key={z.code} className="flex justify-between"><span className="text-slate-600 dark:text-slate-400">{zoneLabel(z.code, lang)}</span><span className="font-mono font-bold">{m(z.revenue)}</span></li>
                ))}
              </ul>
            </div>
          )}
        </Widget>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Widget title={{ en: "Top districts", bn: "শীর্ষ জেলা" }} subtitle={{ en: "By orders", bn: "অর্ডার অনুযায়ী" }} state={state} height={220} testId="orders-by-district">
          {(r) => <RankBars data={r.by_district.slice(0, 10).map((d) => ({ label: d.district_id === null ? (bn ? "অজানা" : "Unknown") : pick(d, lang), value: d.orders }))} ariaLabel={bn ? "জেলা অনুযায়ী অর্ডার" : "Orders by district"} />}
        </Widget>
        <Widget title={{ en: "Cancellation reasons", bn: "বাতিলের কারণ" }} subtitle={{ en: "Orders cancelled in the period", bn: "এই সময়ে বাতিল হওয়া অর্ডার" }} state={state} height={220} testId="orders-cancellations">
          {(r) => (r.cancellation_reasons.length === 0 ? <p className="text-xs text-slate-500 dark:text-slate-400">{bn ? "কোনো বাতিল অর্ডার নেই।" : "No cancelled orders."}</p> : <RankBars data={r.cancellation_reasons.map((c) => ({ label: c.reason ? humanize(c.reason) : bn ? "কারণ দেওয়া হয়নি" : "No reason given", value: c.count }))} colorClass="text-rose-500" ariaLabel={bn ? "বাতিলের কারণ" : "Cancellation reasons"} />)}
        </Widget>
      </div>

      <Widget title={{ en: "How fast orders move", bn: "অর্ডার কত দ্রুত এগোয়" }} subtitle={{ en: "Average time from the order being placed", bn: "অর্ডার করার পর থেকে গড় সময়" }} state={state} height={140} testId="orders-timings">
        {(r) => <Timeline timings={r.timings} lang={lang} />}
      </Widget>
    </div>
  );
}

const STEPS: { key: keyof OrdersReport["timings"]; en: string; bn: string }[] = [
  { key: "confirmed", en: "Confirmed", bn: "নিশ্চিত" },
  { key: "dispatched", en: "Picked up by courier", bn: "কুরিয়ারে হস্তান্তর" },
  { key: "delivered", en: "Delivered", bn: "ডেলিভারি" },
];

/** A simple funnel: each stage's bar is its average time from placement, scaled to the slowest stage. */
function Timeline({ timings, lang }: { timings: OrdersReport["timings"]; lang: "en" | "bn" }) {
  const values = STEPS.map((s) => timings[s.key]?.average_minutes ?? null);
  const max = Math.max(1, ...values.map((v) => v ?? 0));
  return (
    <ol className="space-y-3">
      {STEPS.map((step, i) => {
        const v = values[i];
        const orders = timings[step.key]?.orders ?? 0;
        return (
          <li key={step.key} className="space-y-1">
            <div className="flex items-baseline justify-between text-xs">
              <span className="text-slate-700 dark:text-slate-300">{lang === "bn" ? step.bn : step.en} <span className="text-slate-400">({formatCount(orders, lang)} {lang === "bn" ? "অর্ডার" : "orders"})</span></span>
              <span className="font-mono font-bold text-slate-900 dark:text-white">{formatDuration(v, lang)}</span>
            </div>
            <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden" aria-hidden="true">
              <div className="h-full rounded-full bg-emerald-500" style={{ width: `${v === null ? 0 : Math.max(2, (v / max) * 100)}%` }} />
            </div>
          </li>
        );
      })}
    </ol>
  );
}
