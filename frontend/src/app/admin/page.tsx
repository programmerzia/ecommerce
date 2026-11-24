"use client";

import React from "react";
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
import { useOrders } from "@/context/OrderContext";
import { useLocale } from "@/context/LocaleContext";
import { formatPrice, formatDate } from "@/lib/formatters";

export default function AdminDashboardPage() {
  const { orders, updateOrderStatus } = useOrders();
  const { language } = useLocale();

  const totalRevenue = orders.reduce((sum, o) => sum + o.grandTotal, 0);
  const pendingConfirmationOrders = orders.filter(
    (o) => o.orderStatus === "Pending Confirmation" || o.orderStatus === "Pending Payment"
  );
  const processingOrders = orders.filter(
    (o) => o.orderStatus === "Processing" || o.orderStatus === "Confirmed"
  );
  const shippedOrders = orders.filter(
    (o) => o.orderStatus === "Shipped" || o.orderStatus === "Out for Delivery"
  );
  const deliveredOrders = orders.filter((o) => o.orderStatus === "Delivered");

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
            <span>Fulfill Orders ({pendingConfirmationOrders.length} Pending)</span>
          </Link>
        </div>
      </div>

      {/* Primary KPI Metrics Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Revenue */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 rounded-2xl space-y-2 shadow-subtle transition-colors">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs">
            <span className="font-bold">Total Sales Volume</span>
            <TrendingUp className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <p className="text-2xl font-black text-slate-900 dark:text-white font-mono">
            {formatPrice(totalRevenue, "en")}
          </p>
          <div className="flex items-center gap-1.5 text-[11px] text-emerald-600 dark:text-emerald-400 font-bold">
            <span>+18.4% vs last week</span>
          </div>
        </div>

        {/* Total Orders */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 rounded-2xl space-y-2 shadow-subtle transition-colors">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs">
            <span className="font-bold">Total Orders</span>
            <ShoppingBag className="w-4 h-4 text-blue-600 dark:text-blue-400" />
          </div>
          <p className="text-2xl font-black text-slate-900 dark:text-white font-mono">
            {orders.length} <span className="text-xs font-normal text-slate-500 dark:text-slate-400">orders</span>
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
            {pendingConfirmationOrders.length}{" "}
            <span className="text-xs font-normal text-slate-500 dark:text-slate-400">needs call</span>
          </p>
          <div className="flex items-center gap-1.5 text-[11px] text-amber-600 dark:text-amber-400 font-bold">
            <span>Critical for COD loss prevention</span>
          </div>
        </div>

        {/* Courier Success SLA */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 rounded-2xl space-y-2 shadow-subtle transition-colors">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs">
            <span className="font-bold">Delivery Success Rate</span>
            <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <p className="text-2xl font-black text-emerald-600 dark:text-emerald-400 font-mono">
            96.8%
          </p>
          <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
            <span>Steadfast & Pathao aggregated</span>
          </div>
        </div>
      </div>

      {/* Critical Action: COD Phone Verification Warning Banner */}
      {pendingConfirmationOrders.length > 0 && (
        <div className="bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/30 rounded-2xl p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-subtle">
          <div className="flex items-start gap-3">
            <div className="p-2 bg-amber-100 dark:bg-amber-500/20 text-amber-700 dark:text-amber-400 rounded-xl shrink-0 mt-0.5">
              <PhoneCall className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-amber-900 dark:text-amber-300">
                {pendingConfirmationOrders.length} COD Orders Awaiting Tele-Confirmation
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
              API v2 LIVE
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
              <span>View All ({orders.length})</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
            {orders.slice(0, 5).map((order) => (
              <div
                key={order.id}
                className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
              >
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-bold text-slate-900 dark:text-white">#{order.orderNumber}</span>
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                        order.orderStatus === "Delivered"
                          ? "bg-emerald-100 dark:bg-emerald-500/20 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-500/30"
                          : order.orderStatus === "Shipped" || order.orderStatus === "Out for Delivery"
                          ? "bg-blue-100 dark:bg-blue-500/20 text-blue-800 dark:text-blue-300 border border-blue-200 dark:border-blue-500/30"
                          : order.orderStatus === "Cancelled"
                          ? "bg-red-100 dark:bg-red-500/20 text-red-800 dark:text-red-300 border border-red-200 dark:border-red-500/30"
                          : "bg-amber-100 dark:bg-amber-500/20 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-500/30"
                      }`}
                    >
                      {order.orderStatus}
                    </span>
                  </div>
                  <p className="text-slate-500 dark:text-slate-400 text-[11px]">
                    {order.customerName} ({order.customerPhone}) • {order.address.district}
                  </p>
                </div>

                <div className="flex items-center gap-4">
                  <span className="font-mono font-bold text-slate-900 dark:text-white text-xs">
                    {formatPrice(order.grandTotal, "en")}
                  </span>

                  {order.orderStatus === "Pending Confirmation" ? (
                    <button
                      onClick={() =>
                        updateOrderStatus(
                          order.id,
                          "Confirmed",
                          "Phone call verified by Admin operations."
                        )
                      }
                      className="bg-emerald-600 hover:bg-emerald-500 dark:bg-emerald-500 dark:hover:bg-emerald-400 text-white dark:text-slate-950 font-bold px-3 py-1.5 rounded-lg text-xs transition shadow-sm"
                    >
                      Confirm Phone
                    </button>
                  ) : (
                    <Link
                      href="/admin/orders"
                      className="text-slate-500 dark:text-slate-400 hover:text-emerald-600 dark:hover:text-emerald-400 font-bold text-xs"
                    >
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
