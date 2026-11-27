"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Package, Truck, ChevronLeft, ChevronRight, XCircle, LogIn } from "lucide-react";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { ErrorState } from "@/components/common/ErrorState";
import { useToast } from "@/components/common/ToastProvider";
import { CancelOrderDialog } from "@/components/orders/CancelOrderDialog";
import { OrderThumb } from "@/components/orders/OrderThumb";
import { useAuth } from "@/context/AuthContext";
import { useLocale } from "@/context/LocaleContext";
import { formatDate } from "@/lib/formatters";
import {
  formatMoney,
  orderItemName,
  orderItemVariant,
  ordersApi,
  paymentMethodLabel,
  paymentStatusLabel,
  serializeError,
  statusLabel,
  statusTone,
  STATUS_BADGE_CLASS,
  type OrderSummary,
  type PaginationMeta,
  type SerializedApiError,
} from "@/lib/api";

const PER_PAGE = 10;

export default function AccountOrdersPage() {
  const { language } = useLocale();
  const { user, isLoading: authLoading, openLoginModal } = useAuth();
  const toast = useToast();
  const bn = language === "bn";

  const [orders, setOrders] = useState<OrderSummary[]>([]);
  const [meta, setMeta] = useState<PaginationMeta | null>(null);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<SerializedApiError | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [cancelTarget, setCancelTarget] = useState<OrderSummary | null>(null);

  useEffect(() => {
    if (authLoading || !user) return;
    const controller = new AbortController();
    setLoading(true);
    setError(null);
    ordersApi
      .list(page, PER_PAGE, controller.signal)
      .then((result) => {
        setOrders(result.items);
        setMeta(result.meta);
      })
      .catch((e) => {
        if (!controller.signal.aborted) setError(serializeError(e));
      })
      .finally(() => !controller.signal.aborted && setLoading(false));
    return () => controller.abort();
  }, [authLoading, user, page, reloadKey]);

  const reload = useCallback(() => setReloadKey((k) => k + 1), []);

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      <Navbar />

      <main className="max-w-6xl mx-auto px-4 sm:px-6 w-full py-8 flex-1 space-y-6">
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
          <div className="flex items-center gap-6">
            <Link href="/account" className="text-sm font-bold text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white pb-3 -mb-3.5 transition">
              {bn ? "প্রোফাইল সারাংশ" : "Account Overview"}
            </Link>
            <Link href="/account/orders" className="text-sm font-extrabold text-emerald-600 border-b-2 border-emerald-600 pb-3 -mb-3.5">
              {bn ? "অর্ডার হিস্ট্রি" : "Order History"}
            </Link>
            <Link href="/account/wishlist" className="text-sm font-bold text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white pb-3 -mb-3.5 transition">
              {bn ? "উইশলিস্ট" : "Saved Wishlist"}
            </Link>
          </div>
          <Link href="/track-order" className="text-xs text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white font-bold hidden sm:inline-block">
            {bn ? "অর্ডার ট্র্যাক করুন →" : "Track an order →"}
          </Link>
        </div>

        {!authLoading && !user ? (
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-12 text-center space-y-3">
            <LogIn className="w-10 h-10 text-slate-300 dark:text-slate-600 mx-auto" />
            <p className="font-bold text-slate-800 dark:text-white text-sm">{bn ? "অর্ডার দেখতে সাইন ইন করুন" : "Sign in to see your orders"}</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {bn ? "গেস্ট হিসেবে অর্ডার করলে অর্ডার নম্বর ও ফোন নম্বর দিয়ে ট্র্যাক করুন।" : "Ordered as a guest? Track it with the order number and phone."}
            </p>
            <div className="flex items-center justify-center gap-3 pt-1">
              <button onClick={openLoginModal} className="bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs px-4 py-2.5 rounded-xl transition">
                {bn ? "সাইন ইন" : "Sign in"}
              </button>
              <Link href="/track-order" className="text-xs font-bold text-emerald-600 dark:text-emerald-400 underline">
                {bn ? "অর্ডার ট্র্যাক করুন" : "Track an order"}
              </Link>
            </div>
          </div>
        ) : error ? (
          <ErrorState error={error} onRetry={reload} />
        ) : loading ? (
          <div className="space-y-4" aria-busy="true">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-40 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 animate-pulse" />
            ))}
          </div>
        ) : orders.length === 0 ? (
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-12 text-center space-y-3">
            <Package className="w-10 h-10 text-slate-300 dark:text-slate-600 mx-auto" />
            <p className="font-bold text-slate-800 dark:text-white text-sm">{bn ? "এখনো কোনো অর্ডার নেই" : "No orders yet"}</p>
            <Link href="/" className="inline-block text-xs font-bold text-emerald-600 dark:text-emerald-400 underline">
              {bn ? "কেনাকাটা শুরু করুন" : "Start shopping"}
            </Link>
          </div>
        ) : (
          <div className="space-y-4" data-testid="orders-list">
            {orders.map((order) => (
              <div key={order.id} className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 sm:p-6 shadow-subtle space-y-4" data-testid="order-card">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="font-mono font-black text-sm text-slate-900 dark:text-white">#{order.order_number}</span>
                    <span className="text-xs text-slate-400 dark:text-slate-600">•</span>
                    <span className="text-xs text-slate-500 dark:text-slate-400">{formatDate(order.placed_at, language)}</span>
                    <span className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full ${STATUS_BADGE_CLASS[statusTone(order.display_status)]}`}>
                      {statusLabel(order.display_status, language)}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <Link
                      href={`/account/orders/${order.id}`}
                      className="inline-flex items-center gap-1.5 bg-emerald-50 dark:bg-emerald-950/50 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300 font-bold text-xs px-3 py-1.5 rounded-lg transition border border-emerald-200 dark:border-emerald-800/50"
                    >
                      <Truck className="w-3.5 h-3.5" />
                      <span>{bn ? "দেখুন ও ট্র্যাক করুন" : "View & Track"}</span>
                    </Link>
                    {order.can_cancel && (
                      <button
                        onClick={() => setCancelTarget(order)}
                        className="inline-flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg font-bold transition bg-red-50 dark:bg-red-500/20 hover:bg-red-100 dark:hover:bg-red-500/30 text-red-700 dark:text-red-300 border border-red-200 dark:border-red-500/30"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        <span>{bn ? "বাতিল" : "Cancel"}</span>
                      </button>
                    )}
                  </div>
                </div>

                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {order.items.map((item) => (
                    <div key={item.sku} className="py-2.5 flex items-center gap-3 text-xs">
                      <OrderThumb url={item.thumbnail_url} alt={item.name_en} />
                      <div>
                        <p className="font-bold text-slate-900 dark:text-white">{orderItemName(item, language)}</p>
                        <div className="flex items-center gap-3 text-slate-500 dark:text-slate-400 text-[11px] mt-0.5">
                          {orderItemVariant(item, language) && <span>{orderItemVariant(item, language)}</span>}
                          <span>SKU: {item.sku}</span>
                          <span>{bn ? "পরিমাণ" : "Qty"}: {item.quantity}</span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs">
                  <div className="text-slate-500 dark:text-slate-400 text-[11px]">
                    {bn ? "পেমেন্ট:" : "Payment:"} <strong className="text-slate-800 dark:text-slate-200">{paymentMethodLabel(order.payment_method, language)}</strong> ({paymentStatusLabel(order.payment_status, language)})
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-slate-500 dark:text-slate-400">{bn ? "সর্বমোট:" : "Grand Total:"}</span>
                    <span className="font-mono font-black text-emerald-600 dark:text-emerald-400 text-sm">{formatMoney(order.grand_total, language)}</span>
                  </div>
                </div>
              </div>
            ))}

            {meta && meta.last_page > 1 && (
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 pt-2">
                <span>
                  {bn ? "পৃষ্ঠা" : "Page"} {meta.current_page} / {meta.last_page} • {meta.total} {bn ? "টি অর্ডার" : "orders"}
                </span>
                <div className="flex items-center gap-2">
                  <button onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page <= 1 || loading} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 font-bold disabled:opacity-40">
                    <ChevronLeft className="w-3.5 h-3.5" />
                    {bn ? "আগের" : "Previous"}
                  </button>
                  <button onClick={() => setPage((p) => Math.min(meta.last_page, p + 1))} disabled={page >= meta.last_page || loading} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 font-bold disabled:opacity-40">
                    {bn ? "পরের" : "Next"}
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {cancelTarget && (
          <CancelOrderDialog
            orderNumber={cancelTarget.order_number}
            onClose={() => setCancelTarget(null)}
            onFailure={(failure) => failure.kind === "not_cancellable" && reload()}
            onSubmit={async (reason, key) => {
              const updated = await ordersApi.cancel(cancelTarget.id, reason, key);
              // The server's answer replaces the row: status and can_cancel come from it.
              setOrders((rows) => rows.map((r) => (r.id === updated.id ? { ...r, status: updated.status, display_status: updated.display_status, payment_status: updated.payment_status, can_cancel: updated.can_cancel } : r)));
              setCancelTarget(null);
              toast.success(bn ? "অর্ডার বাতিল হয়েছে" : "Order cancelled");
            }}
          />
        )}
      </main>

      <Footer />
    </div>
  );
}
