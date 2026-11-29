"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  TrendingUp,
  ShoppingBag,
  Clock,
  Truck,
  CheckCircle2,
  AlertTriangle,
  ArrowRight,
  ShieldCheck,
  Package,
  Layers,
  PhoneCall,
  Activity,
  Award,
  PackageX,
  ShieldAlert,
} from "lucide-react";
import { OrderActions } from "@/components/admin/OrderActions";
import { StatCard } from "@/components/admin/StatCard";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { DonutChart, LineChart, RankBars } from "@/components/admin/charts";
import { DateRangePicker } from "@/components/admin/DateRangePicker";
import { Widget } from "@/components/admin/reports/parts";
import { useReport } from "@/components/admin/reports/useReport";
import { formatCount, orderStatusLabel, pick } from "@/components/admin/reports/format";
import { useUrlParams } from "@/components/admin/useUrlParams";
import { cardClass } from "@/components/admin/ui";
import { bucketLabel, chooseGroup, dayLabel, rangeFromParams, trendFromBp, type DateRange } from "@/lib/report-range";
import { ErrorState } from "@/components/common/ErrorState";
import { formatDate } from "@/lib/formatters";
import { useLocale } from "@/context/LocaleContext";
import {
  adminOrders,
  adminReports,
  applyOrderUpdate,
  bpToPercentLabel,
  formatMoney,
  localPhone,
  paymentMethodLabel,
  type AdminOrderRow,
  type Money,
} from "@/lib/api";
import { useStaff } from "@/context/StaffContext";

export default function AdminDashboardPage() {
  const { can } = useStaff();
  const { language } = useLocale();
  const bn = language === "bn";
  const lang = bn ? "bn" : "en";
  const [recent, setRecent] = useState<AdminOrderRow[]>([]);
  const [reloadKey, setReloadKey] = useState(0);
  const canReport = can("reports.view");

  // The range lives in the URL (?from=&to=) so the dashboard is shareable and survives a refresh; nothing is fetched until it is read.
  const { params, set, ready } = useUrlParams();
  const range: DateRange = useMemo(() => rangeFromParams(params.from, params.to), [params.from, params.to]);
  const group = chooseGroup(range);
  const enabled = canReport && ready;
  const deps = [range.from, range.to];

  // The KPI cards come from one reporting call (cached 60 s on the server); every chart and list below is its own call and fails alone.
  const dashState = useReport(() => adminReports.dashboard(range), deps, enabled);
  const salesState = useReport(() => adminReports.sales(range, group), [...deps, group], enabled);
  const ordersState = useReport(() => adminReports.orders(range), deps, enabled);
  const productsState = useReport(() => adminReports.products(range, { sort: "revenue", limit: 5 }), deps, enabled);
  const stockState = useReport(() => adminReports.inventory(range, undefined, 5), deps, enabled);
  const dash = dashState.data;
  const dashError = dashState.error && !dash ? dashState.error : null;
  const retryDashboard = dashState.reload;

  useEffect(() => {
    if (!can("orders.view")) return;
    let cancelled = false;
    adminOrders
      .list({ perPage: 5 })
      .then((list) => !cancelled && setRecent(list.items))
      .catch(() => {
        // the stream stays empty; the orders page shows real errors
      });
    return () => {
      cancelled = true;
    };
  }, [can, reloadKey]);

  const loading = canReport && (!ready || (!dash && !dashError));
  const pendingCount = dash?.orders.pending_confirmation ?? 0;
  const needsReview = dash?.orders.needs_review ?? 0;
  const outOfStock = dash?.inventory.out_of_stock_variants ?? 0;
  const n = (value: number | undefined) => (value === undefined ? "-" : String(value));
  // a figure that did not arrive as money shows a dash, never "NaN"
  const money = (value: Money | undefined) => (typeof value?.amount === "number" ? formatMoney(value, lang) : "-");
  // "vs 12,000 before" under a card, or "no previous data" when the earlier period had nothing to compare with
  const compareHint = (changeBp: number | null | undefined, previous: string | undefined) =>
    previous === undefined ? undefined : changeBp === null ? (bn ? "আগের সময়ের তথ্য নেই" : "No previous data") : bn ? `আগের সময়: ${previous}` : `Previous period: ${previous}`;
  const plural = (count: number, one: string, many = `${one}s`) => `${count} ${count === 1 ? one : many}`;

  return (
    <div className="space-y-8 max-w-7xl mx-auto">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">{bn ? "সারাদেশের অপারেশন" : "Nationwide operations control"}</span>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight mt-0.5">{bn ? "পারফরম্যান্স ড্যাশবোর্ড" : "Performance dashboard"}</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {dash
              ? bn
                ? `${dayLabel(range.from, "bn")} থেকে ${dayLabel(range.to, "bn")} (${dash.timezone}). হালনাগাদ ${formatDate(dash.generated_at, "bn")}।`
                : `${dayLabel(range.from, "en")} to ${dayLabel(range.to, "en")} (${dash.timezone}). Updated ${formatDate(dash.generated_at, "en")}; figures refresh every minute.`
              : bn ? "লাইভ স্টোর থেকে ফুলফিলমেন্ট ও বিক্রয়ের তথ্য" : "Fulfillment and sales figures from the live store"}
          </p>
        </div>

        <div className="flex flex-col sm:items-end gap-3">
          {canReport && <DateRangePicker value={range} onChange={(r) => set({ from: r.from, to: r.to })} />}
          <Link href="/admin/orders" className="inline-flex items-center gap-2 bg-emerald-600 hover:bg-emerald-500 dark:bg-emerald-500 dark:hover:bg-emerald-400 text-white dark:text-slate-950 font-extrabold text-xs px-4 py-2.5 rounded-xl transition shadow-sm active:scale-95">
            <ShoppingBag className="w-4 h-4" />
            <span>{bn ? `অর্ডার দেখুন (${pendingCount} অপেক্ষমাণ)` : `Fulfill orders (${pendingCount} pending)`}</span>
          </Link>
        </div>
      </div>

      {!canReport && (
        <p className="text-xs text-slate-500 dark:text-slate-400 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4">
          Sales and stock figures need the reports permission, which your role does not have. Your orders are below.
        </p>
      )}
      {dashError && <ErrorState error={dashError} onRetry={retryDashboard} />}

      {/* Needs attention: each card is a link to the matching, already filtered list */}
      {canReport && !dashError && (
        <section aria-label={bn ? "মনোযোগ দরকার" : "Needs attention"} className="space-y-3">
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">{bn ? "মনোযোগ দরকার" : "Needs attention"}</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4" data-testid="dashboard-attention">
            <StatCard label={{ en: "Awaiting confirmation call", bn: "কনফার্মেশন কলের অপেক্ষায়" }} value={n(dash?.orders.pending_confirmation)} loading={loading} tone="warning" icon={<PhoneCall />} href="/admin/orders?status=pending_confirmation" hint={{ en: "Confirm by phone before packing", bn: "প্যাক করার আগে ফোনে নিশ্চিত করুন" }} testId="kpi-pending-confirmation" />
            <StatCard label={{ en: "COD flagged for review", bn: "রিভিউয়ের জন্য ফ্ল্যাগ করা COD" }} value={n(dash?.orders.needs_review)} loading={loading} tone={needsReview > 0 ? "danger" : "emerald"} icon={<ShieldAlert />} href="/admin/orders?review=1" hint={{ en: "High total or blocked phone", bn: "বেশি টাকা বা ব্লক করা ফোন" }} testId="kpi-needs-review" />
            <StatCard label={{ en: "Low stock", bn: "কম স্টক" }} value={n(dash?.inventory.low_stock_variants)} loading={loading} tone="warning" icon={<AlertTriangle />} href="/admin/inventory?tab=low" hint={{ en: "Variants at or below their threshold", bn: "সীমার নিচে থাকা ভ্যারিয়েন্ট" }} testId="kpi-low-stock" />
            <StatCard label={{ en: "Out of stock", bn: "স্টক শেষ" }} value={n(dash?.inventory.out_of_stock_variants)} loading={loading} tone={outOfStock > 0 ? "danger" : "emerald"} icon={<PackageX />} href="/admin/inventory?tab=out" hint={{ en: "Variants with nothing available", bn: "কিছুই নেই এমন ভ্যারিয়েন্ট" }} testId="kpi-out-of-stock" />
          </div>
        </section>
      )}

      {canReport && !dashError && (
        <>
          <section aria-label={bn ? "বিক্রয়" : "Sales"} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4" data-testid="dashboard-period-kpis">
              <StatCard label={{ en: "Revenue", bn: "আয়" }} value={money(dash?.comparison?.revenue.value)} loading={loading} icon={<TrendingUp />} trend={trendFromBp(dash?.comparison?.revenue.change_bp, lang)} hint={compareHint(dash?.comparison?.revenue.change_bp, dash?.comparison ? money(dash.comparison.revenue.previous) : undefined)} testId="kpi-revenue" />
              <StatCard label={{ en: "Orders", bn: "অর্ডার" }} value={formatCount(dash?.comparison?.orders.value, lang)} loading={loading} tone="info" icon={<ShoppingBag />} trend={trendFromBp(dash?.comparison?.orders.change_bp, lang)} hint={compareHint(dash?.comparison?.orders.change_bp, dash?.comparison ? formatCount(dash.comparison.orders.previous, lang) : undefined)} testId="kpi-period-orders" />
              <StatCard label={{ en: "Average order value", bn: "গড় অর্ডার মূল্য" }} value={money(dash?.comparison?.average_order_value.value)} loading={loading} tone="info" icon={<Award />} trend={trendFromBp(dash?.comparison?.average_order_value.change_bp, lang)} hint={compareHint(dash?.comparison?.average_order_value.change_bp, dash?.comparison ? money(dash.comparison.average_order_value.previous) : undefined)} testId="kpi-aov" />
              <StatCard label={{ en: "New customers", bn: "নতুন কাস্টমার" }} value={formatCount(dash?.comparison?.new_customers.value, lang)} loading={loading} icon={<Activity />} trend={trendFromBp(dash?.comparison?.new_customers.change_bp, lang)} hint={compareHint(dash?.comparison?.new_customers.change_bp, dash?.comparison ? formatCount(dash.comparison.new_customers.previous, lang) : undefined)} testId="kpi-new-customers" />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4" data-testid="dashboard-kpis">
              <StatCard label={{ en: "Sales today", bn: "আজকের বিক্রয়" }} value={money(dash?.sales.today.amount)} loading={loading} icon={<TrendingUp />} hint={dash ? plural(dash.sales.today.orders, "order") : undefined} testId="kpi-sales-today" />
              <StatCard label={{ en: "Sales this month", bn: "এই মাসের বিক্রয়" }} value={money(dash?.sales.month.amount)} loading={loading} tone="info" icon={<Award />} hint={dash ? plural(dash.sales.month.orders, "order") : undefined} testId="kpi-sales-month" />
              <StatCard label={{ en: "Total orders", bn: "মোট অর্ডার" }} value={n(dash?.orders.total)} loading={loading} tone="info" icon={<ShoppingBag />} href="/admin/orders" hint={dash ? `${dash.orders.cancelled} cancelled` : undefined} testId="kpi-orders-total" />
              <StatCard label={{ en: "COD outstanding", bn: "COD বাকি" }} value={money(dash?.cod.outstanding)} loading={loading} tone="warning" icon={<Layers />} hint={dash ? `${money(dash.cod.collected)} collected` : undefined} testId="kpi-cod-outstanding" />
            </div>

            <Widget
              title={{ en: "Sales over time", bn: "সময় অনুযায়ী বিক্রয়" }}
              subtitle={{ en: `Revenue by ${group}, orders not cancelled`, bn: group === "day" ? "দিন অনুযায়ী আয়, বাতিল ছাড়া" : group === "week" ? "সপ্তাহ অনুযায়ী আয়, বাতিল ছাড়া" : "মাস অনুযায়ী আয়, বাতিল ছাড়া" }}
              state={salesState}
              height={220}
              testId="widget-sales-chart"
              action={<Link href={`/admin/reports?tab=sales&from=${range.from}&to=${range.to}`} className="text-xs font-bold text-emerald-600 dark:text-emerald-400 hover:underline">{bn ? "পূর্ণ রিপোর্ট" : "Full report"}</Link>}
            >
              {(report) => (
                <LineChart
                  series={[{ name: bn ? "আয়" : "Revenue", data: report.series.map((r) => ({ label: bucketLabel(r.date, group, lang), value: r.total_revenue.amount })) }]}
                  format="money"
                  ariaLabel={bn ? "সময় অনুযায়ী আয়" : "Revenue over time"}
                />
              )}
            </Widget>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              <Widget title={{ en: "Orders by status", bn: "স্ট্যাটাস অনুযায়ী অর্ডার" }} state={ordersState} testId="widget-orders-status">
                {(report) => (
                  <DonutChart
                    data={Object.entries(report.by_status).map(([status, count]) => ({ label: orderStatusLabel(status, lang), value: count }))}
                    centerLabel={bn ? "অর্ডার" : "orders"}
                    size={132}
                    ariaLabel={bn ? "স্ট্যাটাস অনুযায়ী অর্ডার" : "Orders by status"}
                  />
                )}
              </Widget>
              <Widget title={{ en: "Payment methods", bn: "পেমেন্ট পদ্ধতি" }} subtitle={{ en: "Orders in the period", bn: "এই সময়ের অর্ডার" }} state={ordersState} testId="widget-payment-split">
                {(report) => (
                  <DonutChart
                    data={report.by_payment_method.map((m) => ({ label: paymentMethodLabel(m.method, lang), value: m.orders }))}
                    centerLabel={bn ? "অর্ডার" : "orders"}
                    size={132}
                    ariaLabel={bn ? "পেমেন্ট পদ্ধতি" : "Payment methods"}
                  />
                )}
              </Widget>
              <Widget title={{ en: "Top 5 products", bn: "সেরা ৫ প্রোডাক্ট" }} subtitle={{ en: "By revenue", bn: "আয় অনুযায়ী" }} state={productsState} testId="widget-top-products">
                {(report) => <RankBars data={report.items.map((p) => ({ label: `${pick(p, lang)}${p.variant_label_en ? ` (${lang === "bn" ? p.variant_label_bn || p.variant_label_en : p.variant_label_en})` : ""}`, value: p.revenue.amount }))} format="money" ariaLabel={bn ? "সেরা প্রোডাক্ট" : "Top products"} />}
              </Widget>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <Widget title={{ en: "Low stock", bn: "কম স্টক" }} subtitle={{ en: "Fewest available first", bn: "সবচেয়ে কম আগে" }} state={stockState} testId="widget-low-stock" action={<Link href="/admin/inventory?tab=low" className="text-xs font-bold text-emerald-600 dark:text-emerald-400 hover:underline">{bn ? "সব দেখুন" : "View all"}</Link>}>
                {(report) =>
                  report.low_stock.items.length === 0 ? (
                    <p className="text-xs text-slate-500 dark:text-slate-400">{bn ? "কম স্টকে কিছু নেই।" : "Nothing is running low."}</p>
                  ) : (
                    <ul className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                      {report.low_stock.items.map((item) => (
                        <li key={item.variant_id} className="py-2 flex items-center justify-between gap-3">
                          <Link href={`/admin/products/${item.product_id}`} className="truncate text-slate-700 dark:text-slate-300 hover:text-emerald-600">{pick(item, lang)} <span className="font-mono text-slate-400">{item.sku}</span></Link>
                          <span className="font-mono font-bold text-amber-600 dark:text-amber-400 shrink-0">{formatCount(item.available, lang)} / {formatCount(item.low_stock_threshold, lang)}</span>
                        </li>
                      ))}
                    </ul>
                  )
                }
              </Widget>
              <section className={`${cardClass} p-5 space-y-3`} data-testid="widget-pending-actions" aria-label={bn ? "অপেক্ষমাণ কাজ" : "Pending actions"}>
                <h3 className="font-extrabold text-sm text-slate-900 dark:text-white">{bn ? "অপেক্ষমাণ কাজ" : "Pending actions"}</h3>
                {dash ? (
                  <ul className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                    {[
                      { href: "/admin/orders?status=pending_confirmation", en: "Orders awaiting confirmation", bn: "কনফার্মেশনের অপেক্ষায় অর্ডার", count: dash.orders.pending_confirmation },
                      { href: "/admin/orders?review=1", en: "COD orders flagged for review", bn: "রিভিউয়ের জন্য ফ্ল্যাগ করা COD", count: dash.orders.needs_review },
                      { href: "/admin/orders?status=confirmed", en: "Confirmed, to pack", bn: "নিশ্চিত, প্যাকিং বাকি", count: dash.orders.confirmed },
                      { href: "/admin/inventory?tab=low", en: "Low stock variants", bn: "কম স্টক ভ্যারিয়েন্ট", count: dash.inventory.low_stock_variants },
                      { href: "/admin/inventory?tab=out", en: "Out of stock variants", bn: "স্টক শেষ ভ্যারিয়েন্ট", count: dash.inventory.out_of_stock_variants },
                    ].map((row) => (
                      <li key={row.href}>
                        <Link href={row.href} className="py-2 flex items-center justify-between gap-3 hover:text-emerald-600 dark:hover:text-emerald-400">
                          <span className="text-slate-700 dark:text-slate-300">{bn ? row.bn : row.en}</span>
                          <span className={`font-mono font-bold ${row.count > 0 ? "text-amber-600 dark:text-amber-400" : "text-slate-400"}`}>{formatCount(row.count, lang)}</span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <div className="h-28 rounded-xl bg-slate-100 dark:bg-slate-800 animate-pulse" aria-busy="true" />
                )}
              </section>
            </div>
          </section>

          <section aria-label={bn ? "পাইপলাইন" : "Pipeline"} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard label={{ en: "Confirmed, to pack", bn: "নিশ্চিত, প্যাকিং বাকি" }} value={n(dash?.orders.confirmed)} loading={loading} icon={<CheckCircle2 />} href="/admin/orders?status=confirmed" hint={{ en: "Ready to send to packing", bn: "প্যাকিংয়ে পাঠানোর জন্য প্রস্তুত" }} testId="kpi-confirmed" />
            <StatCard label={{ en: "In packing", bn: "প্যাকিংয়ে" }} value={n(dash?.orders.processing)} loading={loading} icon={<ShieldCheck />} href="/admin/orders?status=processing" hint={dash ? `${dash.orders.completed} completed, ${dash.orders.delivered} delivered` : undefined} testId="kpi-processing" />
            <StatCard label={{ en: "Delivery success (30 days)", bn: "ডেলিভারি সফলতা (৩০ দিন)" }} value={dash ? bpToPercentLabel(dash.delivery.success_bp) : "-"} loading={loading} tone="info" icon={<Truck />} hint={dash ? `${dash.delivery.delivered} delivered, ${dash.delivery.returned} returned, ${dash.delivery.in_flight} on the way` : undefined} testId="kpi-delivery-success" />
            <StatCard label={{ en: "Customers", bn: "কাস্টমার" }} value={n(dash?.customers.total)} loading={loading} tone="info" icon={<Activity />} href="/admin/customers" hint={dash ? `${dash.customers.new_this_month} new this month` : undefined} testId="kpi-customers" />
          </section>
        </>
      )}

      {/* Orders that need a person to decide */}
      {needsReview > 0 && (
        <div className="bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/30 rounded-2xl p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-subtle" data-testid="review-banner">
          <div className="flex items-start gap-3">
            <div className="p-2 bg-amber-100 dark:bg-amber-500/20 text-amber-700 dark:text-amber-400 rounded-xl shrink-0 mt-0.5">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-amber-900 dark:text-amber-300">
                {needsReview} COD Order{needsReview === 1 ? "" : "s"} Flagged for Review
              </h3>
              <p className="text-xs text-amber-800 dark:text-slate-300 mt-0.5">A high cash-on-delivery total or a blocked phone number. Check them before you confirm.</p>
            </div>
          </div>
          <Link href="/admin/orders?review=1" className="bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-xs px-4 py-2 rounded-xl transition shrink-0 shadow-sm">
            Open Flagged Orders
          </Link>
        </div>
      )}

      {pendingCount > 0 && (
        <div className="bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/30 rounded-2xl p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-subtle">
          <div className="flex items-start gap-3">
            <div className="p-2 bg-amber-100 dark:bg-amber-500/20 text-amber-700 dark:text-amber-400 rounded-xl shrink-0 mt-0.5">
              <Clock className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-amber-900 dark:text-amber-300">{pendingCount} COD Orders Awaiting Tele-Confirmation</h3>
              <p className="text-xs text-amber-800 dark:text-slate-300 mt-0.5">Confirm delivery addresses by phone before dispatching to prevent RTO (Return to Origin) courier charges.</p>
            </div>
          </div>
          <Link href="/admin/orders?status=pending_confirmation" className="bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-xs px-4 py-2 rounded-xl transition shrink-0 shadow-sm">
            Review Queue
          </Link>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Payments and delivery */}
        <div className={`${cardClass} p-6 space-y-4`}>
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
            <h3 className="font-extrabold text-sm text-slate-900 dark:text-white">{bn ? "পেমেন্ট ও ডেলিভারি" : "Payments & delivery"}</h3>
            <span className="text-[10px] font-mono text-emerald-600 dark:text-emerald-400 font-bold bg-emerald-50 dark:bg-emerald-950/40 px-2 py-0.5 rounded border border-emerald-200 dark:border-emerald-800">MANUAL BOOKING</span>
          </div>

          {dash ? (
            <div className="space-y-4 text-xs" data-testid="payments-panel">
              <div className="space-y-1.5">
                {dash.payments.by_status.map((row) => (
                  <div key={row.status} className="flex items-center justify-between">
                    <span className="capitalize text-slate-600 dark:text-slate-400">{row.status.replace(/_/g, " ")} ({row.count})</span>
                    <span className="font-mono font-bold text-slate-900 dark:text-white">{money(row.amount)}</span>
                  </div>
                ))}
                {dash.payments.by_status.length === 0 && <p className="text-slate-500 dark:text-slate-400">No payments yet.</p>}
              </div>
              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-1.5">
                <div className="flex items-center justify-between"><span className="text-slate-600 dark:text-slate-400">Parcels on the way</span><span className="font-mono font-bold">{dash.delivery.in_flight}</span></div>
                <div className="flex items-center justify-between"><span className="text-slate-600 dark:text-slate-400">Average time to deliver</span><span className="font-mono font-bold">{dash.delivery.average_hours === null ? "-" : `${dash.delivery.average_hours} h`}</span></div>
              </div>
            </div>
          ) : (
            <p className="text-xs text-slate-500 dark:text-slate-400" data-testid="courier-panel-note">
              {canReport ? "Loading payment and delivery figures..." : "Payment and delivery figures need the reports permission."}
            </p>
          )}
        </div>

        {/* Quick Recent Orders */}
        <div className={`lg:col-span-2 ${cardClass} p-6 space-y-4`}>
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
            <div>
              <h3 className="font-extrabold text-sm text-slate-900 dark:text-white">{bn ? "সাম্প্রতিক অর্ডার" : "Recent orders"}</h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">Live transaction lifecycle updates</p>
            </div>
            <Link href="/admin/orders" className="text-xs font-bold text-emerald-600 dark:text-emerald-400 hover:underline inline-flex items-center gap-1">
              <span>View all ({n(dash?.orders.total)})</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
            {recent.length === 0 && <p className="py-6 text-center text-xs text-slate-500 dark:text-slate-400">No orders yet.</p>}
            {recent.map((order) => (
              <div key={order.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2">
                    <Link href={`/admin/orders/${order.id}`} className="font-mono font-bold text-slate-900 dark:text-white hover:text-emerald-600 dark:hover:text-emerald-400">#{order.order_number}</Link>
                    <StatusBadge status={order.display_status} kind="display" />
                  </div>
                  <p className="text-slate-500 dark:text-slate-400 text-[11px]">
                    {order.customer_name} ({localPhone(order.customer_phone)}) • {order.delivery_zone_code.replace(/_/g, " ")}
                  </p>
                </div>

                <div className="flex items-center gap-4">
                  <span className="font-mono font-bold text-slate-900 dark:text-white text-xs">{formatMoney(order.grand_total, lang)}</span>
                  {order.status === "pending_confirmation" && can("orders.manage") ? (
                    <OrderActions
                      orderId={order.id}
                      orderNumber={order.order_number}
                      status={order.status}
                      onUpdated={(updated) => setRecent((rows) => rows.map((r) => (r.id === updated.id ? applyOrderUpdate(r, updated) : r)))}
                      onConflict={() => setReloadKey((k) => k + 1)}
                    />
                  ) : (
                    <Link href={`/admin/orders/${order.id}`} className="text-slate-500 dark:text-slate-400 hover:text-emerald-600 dark:hover:text-emerald-400 font-bold text-xs">
                      Manage →
                    </Link>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {dash && (
        <section aria-label="Catalog" className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <StatCard label={{ en: "Active products", bn: "সক্রিয় প্রোডাক্ট" }} value={String(dash.products.active)} icon={<Package />} href="/admin/products" hint={`${dash.products.total} in total`} testId="kpi-products" />
        </section>
      )}
    </div>
  );
}
