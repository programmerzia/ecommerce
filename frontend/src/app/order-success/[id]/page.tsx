"use client";

import React, { use, useEffect, useState } from "react";
import Link from "next/link";
import { CheckCircle2, Home, Package, Search } from "lucide-react";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { ErrorState } from "@/components/common/ErrorState";
import { OrderDetailView } from "@/components/orders/OrderDetailView";
import { OrderReceiptView } from "@/components/checkout/OrderReceiptView";
import { useAuth } from "@/context/AuthContext";
import { useLocale } from "@/context/LocaleContext";
import { ordersApi, receiptStore, serializeError, isNotFound, type OrderDetail, type OrderReceipt, type SerializedApiError } from "@/lib/api";

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors">
      <Navbar />
      <main className="max-w-4xl mx-auto px-4 sm:px-6 w-full py-10 flex-1 space-y-6">{children}</main>
      <Footer />
    </div>
  );
}

/**
 * Where checkout lands. Right after placing, the receipt this tab saved is the confirmation. Without it
 * (another tab, a bookmark, the next day) a signed-in customer's order is read from the API; a guest is
 * pointed at the track page, which needs the order number and phone.
 */
export default function OrderSuccessPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { language } = useLocale();
  const { user, isLoading: authLoading, openLoginModal } = useAuth();
  const bn = language === "bn";

  const [receipt, setReceipt] = useState<OrderReceipt | null | undefined>(undefined);
  useEffect(() => setReceipt(receiptStore.get(id)), [id]);

  const [order, setOrder] = useState<OrderDetail | null>(null);
  const [error, setError] = useState<SerializedApiError | null>(null);
  const [loading, setLoading] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  const needsLookup = receipt === null && !!user;
  useEffect(() => {
    if (!needsLookup) return;
    const controller = new AbortController();
    setLoading(true);
    setError(null);
    ordersApi
      .get(id, controller.signal)
      .then(setOrder)
      .catch((e) => !controller.signal.aborted && setError(serializeError(e)))
      .finally(() => !controller.signal.aborted && setLoading(false));
    return () => controller.abort();
  }, [id, needsLookup, reloadKey]);

  if (receipt) return <OrderReceiptView receipt={receipt} />;
  if (receipt === undefined || authLoading) return <div className="min-h-screen bg-slate-50 dark:bg-slate-950" aria-busy="true" />;

  if (user) {
    if (error) {
      return (
        <Shell>
          {isNotFound(error) ? (
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-10 text-center space-y-3">
              <p className="font-bold text-slate-800 dark:text-white">{bn ? "অর্ডারটি পাওয়া যায়নি" : "Order not found."}</p>
              <p className="text-xs text-slate-500 dark:text-slate-400">{bn ? "এটি আপনার অ্যাকাউন্টের অর্ডার নয়।" : "It is not on your account."}</p>
              <Link href="/track-order" className="text-emerald-600 dark:text-emerald-400 text-xs font-bold underline">
                {bn ? "অর্ডার ট্র্যাক করুন" : "Track an order"}
              </Link>
            </div>
          ) : (
            <ErrorState error={error} onRetry={() => setReloadKey((k) => k + 1)} />
          )}
        </Shell>
      );
    }
    if (loading || !order) return <Shell><div className="h-64 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 animate-pulse" aria-busy="true" /></Shell>;

    return (
      <Shell>
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 flex items-center gap-4 shadow-subtle">
          <div className="w-12 h-12 rounded-full bg-emerald-100 dark:bg-emerald-950/80 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-7 h-7" />
          </div>
          <div className="flex-1">
            <h1 className="text-lg font-black text-slate-900 dark:text-white">{bn ? "আপনার অর্ডারের বিবরণ" : "Your order"}</h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 font-mono">#{order.order_number}</p>
          </div>
          <Link href="/" className="inline-flex items-center gap-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 font-bold text-xs px-4 py-2.5 rounded-xl transition">
            <Home className="w-4 h-4" />
            <span>{bn ? "হোমপেজ" : "Return to Store"}</span>
          </Link>
        </div>
        <OrderDetailView order={order} cancel={(reason, key) => ordersApi.cancel(order.id, reason, key)} onOrderChange={setOrder} onRefresh={() => setReloadKey((k) => k + 1)} />
      </Shell>
    );
  }

  // A guest with no receipt in this tab: the API will not show an order without proof of the phone.
  return (
    <Shell>
      <div className="max-w-md mx-auto bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-8 text-center space-y-4" data-testid="order-success-guest">
        <div className="w-12 h-12 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 flex items-center justify-center mx-auto">
          <Package className="w-6 h-6" />
        </div>
        <p className="font-bold text-slate-800 dark:text-white">{bn ? "অর্ডারের বিবরণ এখানে নেই" : "We cannot show this order here"}</p>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          {bn
            ? "অর্ডার নম্বর ও মোবাইল নম্বর দিয়ে অর্ডার ট্র্যাক করুন, অথবা সাইন ইন করুন।"
            : "Track it with the order number and the phone you ordered with, or sign in to see your orders."}
        </p>
        <div className="flex items-center justify-center gap-3">
          <Link href="/track-order" className="inline-flex items-center gap-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs px-4 py-2.5 rounded-xl transition">
            <Search className="w-4 h-4" />
            <span>{bn ? "অর্ডার ট্র্যাক করুন" : "Track an order"}</span>
          </Link>
          <button onClick={openLoginModal} className="text-xs font-bold text-emerald-600 dark:text-emerald-400 underline">
            {bn ? "সাইন ইন" : "Sign in"}
          </button>
        </div>
      </div>
    </Shell>
  );
}
