"use client";

import React, { useEffect, useState } from "react";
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
  ChevronRight,
  Package,
  Layers,
  PhoneCall,
  Activity,
  Award
} from "lucide-react";
import { OrderActions } from "@/components/admin/OrderActions";
import { ErrorState } from "@/components/common/ErrorState";
import { formatDate } from "@/lib/formatters";
import {
  adminOrders,
  adminReports,
  applyOrderUpdate,
  bpToPercentLabel,
  formatMoney,
  localPhone,
  serializeError,
  statusLabel,
  statusTone,
  STATUS_BADGE_CLASS,
  type AdminDashboard,
  type AdminOrderRow,
  type Money,
  type SerializedApiError,
} from "@/lib/api";
import { useStaff } from "@/context/StaffContext";

function Kpi({ label, icon, value, note, tone, testId }: { label: string; icon: React.ReactNode; value: string; note: string; tone?: "amber" | "emerald" | "rose"; testId: string }) {
  const color = tone === "amber" ? "text-amber-600 dark:text-amber-400" : tone === "emerald" ? "text-emerald-600 dark:text-emerald-400" : tone === "rose" ? "text-rose-600 dark:text-rose-400" : "text-slate-900 dark:text-white";
  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 rounded-2xl space-y-2 shadow-subtle transition-colors">
      <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs">
        <span className="font-bold">{label}</span>
        {icon}
      </div>
      <p className={`text-2xl font-black font-mono ${color}`} data-testid={testId}>{value}</p>
      <p className="text-[11px] text-slate-500 dark:text-slate-400">{note}</p>
    </div>
  );
}

export default function AdminDashboardPage() {
  const { can } = useStaff();
  const [recent, setRecent] = useState<AdminOrderRow[]>([]);
  const [dash, setDash] = useState<AdminDashboard | null>(null);
  const [dashError, setDashError] = useState<SerializedApiError | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const canReport = can("reports.view");

  // The KPI cards come from one reporting call (cached 60 s on the server); the recent-orders stream is a small list query.
  useEffect(() => {
    if (!canReport) return;
    let cancelled = false;
    adminReports
      .dashboard()
      .then((d) => {
        if (cancelled) return;
        setDash(d);
        setDashError(null);
      })
      .catch((e) => !cancelled && setDashError(serializeError(e)));
    return () => {
      cancelled = true;
    };
  }, [canReport, reloadKey]);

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

  const pendingCount = dash?.orders.pending_confirmation ?? 0;
  const needsReview = dash?.orders.needs_review ?? 0;
  const n = (value: number | undefined) => (value === undefined ? "-" : value);
  // a figure that did not arrive as money shows a dash, never "NaN"
  const money = (value: Money | undefined) => (typeof value?.amount === "number" ? formatMoney(value, "en") : "-");

  return (
    <div className="space-y-8 max-w-7xl mx-auto">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
            Nationwide Operations Control
          </span>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight mt-0.5">
            Executive Performance Dashboard
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {dash ? `Updated ${formatDate(dash.generated_at, "en")} (${dash.timezone}). Figures refresh every minute.` : "Fulfillment and sales figures from the live store"}
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Link
            href="/admin/orders"
            className="inline-flex items-center gap-2 bg-emerald-600 hover:bg-emerald-500 dark:bg-emerald-500 dark:hover:bg-emerald-400 text-white dark:text-slate-950 font-extrabold text-xs px-4 py-2.5 rounded-xl transition shadow-sm active:scale-95"
          >
            <ShoppingBag className="w-4 h-4" />
            <span>Fulfill Orders ({pendingCount} Pending)</span>
          </Link>
        </div>
      </div>

      {!canReport && (
        <p className="text-xs text-slate-500 dark:text-slate-400 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4">
          Sales and stock figures need the reports permission, which your role does not have. Your orders are below.
        </p>
      )}
      {dashError && <ErrorState error={dashError} onRetry={() => setReloadKey((k) => k + 1)} />}

      {dash && (
        <>
          {/* Sales */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4" data-testid="dashboard-kpis">
            <Kpi label="Sales Today" icon={<TrendingUp className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />} value={money(dash.sales.today.amount)} note={`${dash.sales.today.orders} order${dash.sales.today.orders === 1 ? "" : "s"}`} testId="kpi-sales-today" />
            <Kpi label="Sales This Month" icon={<Award className="w-4 h-4 text-blue-600 dark:text-blue-400" />} value={money(dash.sales.month.amount)} note={`${dash.sales.month.orders} order${dash.sales.month.orders === 1 ? "" : "s"}`} testId="kpi-sales-month" />
            <Kpi label="Total Orders" icon={<ShoppingBag className="w-4 h-4 text-blue-600 dark:text-blue-400" />} value={String(n(dash.orders.total))} note={`${dash.orders.cancelled} cancelled`} testId="kpi-orders-total" />
            <Kpi label="COD Verification Queue" icon={<Clock className="w-4 h-4 text-amber-500" />} value={String(dash.orders.pending_confirmation)} tone="amber" note="Orders waiting for a confirmation call" testId="kpi-pending-confirmation" />
          </div>

          {/* Pipeline and money */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <Kpi label="Confirmed, To Pack" icon={<CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />} value={String(dash.orders.confirmed)} note="Ready to send to packing" testId="kpi-confirmed" />
            <Kpi label="In Packing" icon={<ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />} value={String(dash.orders.processing)} tone="emerald" note={`${dash.orders.completed} completed, ${dash.orders.delivered} delivered`} testId="kpi-processing" />
            <Kpi label="COD Outstanding" icon={<Layers className="w-4 h-4 text-amber-500" />} value={money(dash.cod.outstanding)} note={`${money(dash.cod.collected)} collected`} testId="kpi-cod-outstanding" />
            <Kpi label="Delivery Success (30 days)" icon={<Truck className="w-4 h-4 text-teal-600 dark:text-teal-400" />} value={bpToPercentLabel(dash.delivery.success_bp)} note={`${dash.delivery.delivered} delivered, ${dash.delivery.returned} returned, ${dash.delivery.in_flight} on the way`} testId="kpi-delivery-success" />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <Kpi label="Customers" icon={<Activity className="w-4 h-4 text-blue-600 dark:text-blue-400" />} value={String(dash.customers.total)} note={`${dash.customers.new_this_month} new this month`} testId="kpi-customers" />
            <Kpi label="Products" icon={<Package className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />} value={String(dash.products.active)} note={`${dash.products.total} in total`} testId="kpi-products" />
            <Kpi label="Low Stock" icon={<AlertTriangle className="w-4 h-4 text-amber-500" />} value={String(dash.inventory.low_stock_variants)} tone="amber" note="Variants at or below their threshold" testId="kpi-low-stock" />
            <Kpi label="Out of Stock" icon={<AlertTriangle className="w-4 h-4 text-rose-500" />} value={String(dash.inventory.out_of_stock_variants)} tone="rose" note="Variants with nothing available" testId="kpi-out-of-stock" />
          </div>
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

      {/* Critical Action: COD Phone Verification Warning Banner */}
      {pendingCount > 0 && (
        <div className="bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/30 rounded-2xl p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-subtle">
          <div className="flex items-start gap-3">
            <div className="p-2 bg-amber-100 dark:bg-amber-500/20 text-amber-700 dark:text-amber-400 rounded-xl shrink-0 mt-0.5">
              <PhoneCall className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-amber-900 dark:text-amber-300">
                {pendingCount} COD Orders Awaiting Tele-Confirmation
              </h3>
              <p className="text-xs text-amber-800 dark:text-slate-300 mt-0.5">
                Per Bangladesh commerce standards, confirm delivery addresses by phone before dispatching to prevent RTO (Return to Origin) courier charges.
              </p>
            </div>
          </div>

          <Link
            href="/admin/orders"
            className="bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-xs px-4 py-2 rounded-xl transition shrink-0 shadow-sm"
          >
            Review Queue
          </Link>
        </div>
      )}

      {/* Fulfillment Logistics & Carriers Status */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Payments and delivery */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 rounded-2xl space-y-4 shadow-subtle transition-colors">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
            <h3 className="font-extrabold text-sm text-slate-900 dark:text-white">Payments & Delivery</h3>
            <span className="text-[10px] font-mono text-emerald-600 dark:text-emerald-400 font-bold bg-emerald-50 dark:bg-emerald-950/40 px-2 py-0.5 rounded border border-emerald-200 dark:border-emerald-800">
              MANUAL BOOKING
            </span>
          </div>

          {dash ? (
            <div className="space-y-3 text-xs" data-testid="payments-panel">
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

        {/* Quick Recent Orders Table */}
        <div className="lg:col-span-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 rounded-2xl space-y-4 shadow-subtle transition-colors">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
            <div>
              <h3 className="font-extrabold text-sm text-slate-900 dark:text-white">Recent Orders Stream</h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">Live transaction lifecycle updates</p>
            </div>
            <Link
              href="/admin/orders"
              className="text-xs font-bold text-emerald-600 dark:text-emerald-400 hover:underline inline-flex items-center gap-1"
            >
              <span>View All ({n(dash?.orders.total)})</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
            {recent.length === 0 && <p className="py-6 text-center text-xs text-slate-500 dark:text-slate-400">No orders yet.</p>}
            {recent.map((order) => (
              <div key={order.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-bold text-slate-900 dark:text-white">#{order.order_number}</span>
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${STATUS_BADGE_CLASS[statusTone(order.display_status)]}`}>
                      {statusLabel(order.display_status, "en")}
                    </span>
                  </div>
                  <p className="text-slate-500 dark:text-slate-400 text-[11px]">
                    {order.customer_name} ({localPhone(order.customer_phone)}) • {order.delivery_zone_code.replace(/_/g, " ")}
                  </p>
                </div>

                <div className="flex items-center gap-4">
                  <span className="font-mono font-bold text-slate-900 dark:text-white text-xs">{formatMoney(order.grand_total, "en")}</span>
                  {order.status === "pending_confirmation" && can("orders.manage") ? (
                    <OrderActions
                      orderId={order.id}
                      orderNumber={order.order_number}
                      status={order.status}
                      onUpdated={(updated) => setRecent((rows) => rows.map((r) => (r.id === updated.id ? applyOrderUpdate(r, updated) : r)))}
                      onConflict={() => setReloadKey((k) => k + 1)}
                    />
                  ) : (
                    <Link href="/admin/orders" className="text-slate-500 dark:text-slate-400 hover:text-emerald-600 dark:hover:text-emerald-400 font-bold text-xs">
                      Manage →
                    </Link>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
