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
import { adminOrders, applyOrderUpdate, formatMoney, localPhone, statusLabel, statusTone, STATUS_BADGE_CLASS, type AdminOrderRow } from "@/lib/api";
import { useStaff } from "@/context/StaffContext";

/** Counts come from the list endpoint's `meta.total` with a status filter: one tiny query each. */
interface Counts {
  total: number;
  pendingConfirmation: number;
  confirmed: number;
  processing: number;
}

export default function AdminDashboardPage() {
  const { can } = useStaff();
  const [recent, setRecent] = useState<AdminOrderRow[]>([]);
  const [counts, setCounts] = useState<Counts | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!can("orders.view")) return;
    let cancelled = false;
    const total = (status?: string) => adminOrders.list({ status, perPage: 1 }).then((r) => r.meta.total);
    Promise.all([adminOrders.list({ perPage: 5 }), total(), total("pending_confirmation"), total("confirmed"), total("processing")])
      .then(([list, all, pending, confirmed, processing]) => {
        if (cancelled) return;
        setRecent(list.items);
        setCounts({ total: all, pendingConfirmation: pending, confirmed, processing });
      })
      .catch(() => {
        // the cards stay blank; the orders page shows real errors
      });
    return () => {
      cancelled = true;
    };
  }, [can, reloadKey]);

  const pendingCount = counts?.pendingConfirmation ?? 0;
  const dash = (n: number | undefined) => (n === undefined ? "-" : n);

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
            Real-time fulfillment metrics across 8 divisions & 64 districts in Bangladesh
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

      {/* Primary KPI Metrics Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Confirmed, waiting for the warehouse */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 rounded-2xl space-y-2 shadow-subtle transition-colors">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs">
            <span className="font-bold">Confirmed, To Pack</span>
            <TrendingUp className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <p className="text-2xl font-black text-slate-900 dark:text-white font-mono">{dash(counts?.confirmed)}</p>
          <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
            <span>Ready for Send to Packing</span>
          </div>
        </div>

        {/* Total Orders */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 rounded-2xl space-y-2 shadow-subtle transition-colors">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs">
            <span className="font-bold">Total Orders</span>
            <ShoppingBag className="w-4 h-4 text-blue-600 dark:text-blue-400" />
          </div>
          <p className="text-2xl font-black text-slate-900 dark:text-white font-mono">
            {dash(counts?.total)} <span className="text-xs font-normal text-slate-500 dark:text-slate-400">orders</span>
          </p>
          <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
            <span>12-state state machine</span>
          </div>
        </div>

        {/* Pending Phone Confirmations */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 rounded-2xl space-y-2 shadow-subtle transition-colors">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs">
            <span className="font-bold">COD Verification Queue</span>
            <Clock className="w-4 h-4 text-amber-500" />
          </div>
          <p className="text-2xl font-black text-amber-600 dark:text-amber-400 font-mono">
            {dash(counts?.pendingConfirmation)}{" "}
            <span className="text-xs font-normal text-slate-500 dark:text-slate-400">needs call</span>
          </p>
          <div className="flex items-center gap-1.5 text-[11px] text-amber-600 dark:text-amber-400 font-bold">
            <span>Critical for COD loss prevention</span>
          </div>
        </div>

        {/* In packing */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 rounded-2xl space-y-2 shadow-subtle transition-colors">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs">
            <span className="font-bold">In Packing</span>
            <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <p className="text-2xl font-black text-emerald-600 dark:text-emerald-400 font-mono">{dash(counts?.processing)}</p>
          <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
            <span>Shipping arrives in a later stage</span>
          </div>
        </div>
      </div>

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
        {/* Carrier Integrations */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 rounded-2xl space-y-4 shadow-subtle transition-colors">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
            <h3 className="font-extrabold text-sm text-slate-900 dark:text-white">Logistics Couriers</h3>
            <span className="text-[10px] font-mono text-emerald-600 dark:text-emerald-400 font-bold bg-emerald-50 dark:bg-emerald-950/40 px-2 py-0.5 rounded border border-emerald-200 dark:border-emerald-800">
              COMING WITH SHIPPING
            </span>
          </div>

          <div className="space-y-3 text-xs">
            <div className="p-3 bg-slate-50 dark:bg-slate-950/60 rounded-xl border border-slate-200 dark:border-slate-800 space-y-1">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-900 dark:text-slate-200">Steadfast Courier</span>
                <span className="text-emerald-600 dark:text-emerald-400 font-bold text-[10px]">96.2% On-time</span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">Coverage: 64 Districts nationwide hub</p>
              <div className="text-[10px] text-slate-500 dark:text-slate-500 font-mono pt-1">
                Rates: ৳60 Dhaka • ৳120 Outside • 1.0% COD
              </div>
            </div>

            <div className="p-3 bg-slate-50 dark:bg-slate-950/60 rounded-xl border border-slate-200 dark:border-slate-800 space-y-1">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-900 dark:text-slate-200">Pathao Courier</span>
                <span className="text-emerald-600 dark:text-emerald-400 font-bold text-[10px]">98.4% On-time</span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">Coverage: Dhaka Metro same-day express</p>
              <div className="text-[10px] text-slate-500 dark:text-slate-500 font-mono pt-1">
                Rates: ৳65 Dhaka • ৳130 Outside • 1.0% COD
              </div>
            </div>

            <div className="p-3 bg-slate-50 dark:bg-slate-950/60 rounded-xl border border-slate-200 dark:border-slate-800 space-y-1">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-900 dark:text-slate-200">REDX Logistics</span>
                <span className="text-emerald-600 dark:text-emerald-400 font-bold text-[10px]">94.1% On-time</span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">Coverage: Sub-district delivery network</p>
              <div className="text-[10px] text-slate-500 dark:text-slate-500 font-mono pt-1">
                Rates: ৳60 Dhaka • ৳125 Outside • 1.5% COD
              </div>
            </div>
          </div>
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
              <span>View All ({dash(counts?.total)})</span>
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
