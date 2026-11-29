"use client";

import React, { use, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, LogIn } from "lucide-react";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { ErrorState } from "@/components/common/ErrorState";
import { OrderDetailView } from "@/components/orders/OrderDetailView";
import { useToast } from "@/components/common/ToastProvider";
import { useAuth } from "@/context/AuthContext";
import { useLocale } from "@/context/LocaleContext";
import { ordersApi, serializeError, isNotFound, type OrderDetail, type SerializedApiError } from "@/lib/api";

export default function AccountOrderDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { language } = useLocale();
  const { user, isLoading: authLoading, openLoginModal } = useAuth();
  const toast = useToast();
  const bn = language === "bn";

  const [order, setOrder] = useState<OrderDetail | null>(null);
  const [error, setError] = useState<SerializedApiError | null>(null);
  const [loading, setLoading] = useState(true);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (authLoading || !user) return;
    const controller = new AbortController();
    setLoading(true);
    setError(null);
    ordersApi
      .get(id, controller.signal)
      .then(setOrder)
      .catch((e) => !controller.signal.aborted && setError(serializeError(e)))
      .finally(() => !controller.signal.aborted && setLoading(false));
    return () => controller.abort();
  }, [id, authLoading, user, reloadKey]);

  const refresh = useCallback(() => setReloadKey((k) => k + 1), []);

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors">
      <Navbar />
      <main className="max-w-4xl mx-auto px-4 sm:px-6 w-full py-8 flex-1 space-y-6">
        <Link href="/account/orders" className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white">
          <ArrowLeft className="w-3.5 h-3.5" />
          {bn ? "সব অর্ডার" : "All orders"}
        </Link>

        {!authLoading && !user ? (
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-12 text-center space-y-3">
            <LogIn className="w-10 h-10 text-slate-300 dark:text-slate-600 mx-auto" />
            <p className="font-bold text-slate-800 dark:text-white text-sm">{bn ? "অর্ডার দেখতে সাইন ইন করুন" : "Sign in to see this order"}</p>
            <button onClick={openLoginModal} className="bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs px-4 py-2.5 rounded-xl transition">
              {bn ? "সাইন ইন" : "Sign in"}
            </button>
          </div>
        ) : error ? (
          isNotFound(error) ? (
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-10 text-center space-y-2">
              <p className="font-bold text-slate-800 dark:text-white text-sm">{bn ? "অর্ডারটি পাওয়া যায়নি" : "Order not found"}</p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {bn ? "এটি আপনার অ্যাকাউন্টের অর্ডার নয়। গেস্ট অর্ডার হলে ট্র্যাক পেজ ব্যবহার করুন।" : "It is not on your account. For a guest order, use the track page."}
              </p>
              <Link href="/track-order" className="inline-block text-xs font-bold text-emerald-600 dark:text-emerald-400 underline">
                {bn ? "অর্ডার ট্র্যাক করুন" : "Track an order"}
              </Link>
            </div>
          ) : (
            <ErrorState error={error} onRetry={refresh} />
          )
        ) : loading || !order ? (
          <div className="h-64 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 animate-pulse" aria-busy="true" />
        ) : (
          <OrderDetailView
            order={order}
            cancel={(reason, key) => ordersApi.cancel(order.id, reason, key)}
            onOrderChange={(updated) => {
              setOrder(updated);
              toast.success(bn ? "অর্ডার বাতিল হয়েছে" : "Order cancelled");
            }}
            onRefresh={refresh}
            reviewable
            returnAs="customer"
          />
        )}
      </main>
      <Footer />
    </div>
  );
}
