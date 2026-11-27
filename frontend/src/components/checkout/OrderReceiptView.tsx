"use client";

import React from "react";
import Link from "next/link";
import { CheckCircle2, Home, Package } from "lucide-react";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { useLocale } from "@/context/LocaleContext";
import { formatMoney, type OrderReceipt, type PaymentMethodCode } from "@/lib/api";

const METHOD_LABEL: Record<PaymentMethodCode, { en: string; bn: string }> = {
  cod: { en: "Cash on Delivery", bn: "ক্যাশ অন ডেলিভারি" },
  bkash: { en: "bKash", bn: "বিকাশ" },
  nagad: { en: "Nagad", bn: "নগদ" },
  card: { en: "Card", bn: "কার্ড" },
};

/** The confirmation of an order the API just placed: the order number, total and method are the server's answer. */
export function OrderReceiptView({ receipt }: { receipt: OrderReceipt }) {
  const { language } = useLocale();
  const bn = language === "bn";

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors">
      <Navbar />
      <main className="max-w-4xl mx-auto px-4 sm:px-6 w-full py-10 flex-1">
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-8 text-center space-y-4 shadow-subtle transition-colors">
          <div className="w-16 h-16 rounded-full bg-emerald-100 dark:bg-emerald-950/80 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-10 h-10" />
          </div>

          <div>
            <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider">
              {bn ? "অর্ডারটি সফল হয়েছে" : "Order Successfully Placed"}
            </span>
            <h1 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight mt-1">
              {bn ? "ধন্যবাদ! আপনার অর্ডারটি গ্রহণ করা হয়েছে।" : "Thank You For Your Order!"}
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto mt-1.5">
              {bn
                ? `আমরা ${receipt.customer_phone} নম্বরে ফোন করে অর্ডারটি নিশ্চিত করব।`
                : `We will call ${receipt.customer_phone} to confirm your order.`}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 max-w-xl mx-auto pt-2 text-xs">
            <div className="bg-slate-50 dark:bg-slate-800/60 p-3 rounded-xl border border-slate-200 dark:border-slate-800">
              <span className="text-[10px] text-slate-400 dark:text-slate-500 uppercase font-semibold block">{bn ? "অর্ডার নম্বর" : "Order Number"}</span>
              <span className="font-mono font-bold text-slate-900 dark:text-white" data-testid="receipt-number">{receipt.order_number}</span>
            </div>
            <div className="bg-slate-50 dark:bg-slate-800/60 p-3 rounded-xl border border-slate-200 dark:border-slate-800">
              <span className="text-[10px] text-slate-400 dark:text-slate-500 uppercase font-semibold block">{bn ? "পেমেন্ট" : "Payment"}</span>
              <span className="font-bold text-slate-900 dark:text-white">{METHOD_LABEL[receipt.payment_method][language]}</span>
            </div>
            <div className="bg-slate-50 dark:bg-slate-800/60 p-3 rounded-xl border border-slate-200 dark:border-slate-800">
              <span className="text-[10px] text-slate-400 dark:text-slate-500 uppercase font-semibold block">{bn ? "মোট" : "Total Amount"}</span>
              <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400" data-testid="receipt-total">{formatMoney(receipt.grand_total, language)}</span>
            </div>
          </div>

          <p className="text-xs text-slate-500 dark:text-slate-400">
            {bn ? "ডেলিভারি ঠিকানা:" : "Delivering to:"} <span className="font-semibold text-slate-700 dark:text-slate-200">{receipt.address_line}, {receipt.area}</span>
          </p>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-3">
            <Link
              href={`/track-order?order=${receipt.order_number}&phone=${receipt.customer_phone}`}
              className="inline-flex items-center gap-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs px-5 py-3 rounded-xl transition shadow-sm active:scale-95"
            >
              <Package className="w-4 h-4" />
              <span>{bn ? "অর্ডার ট্র্যাক করুন" : "Track Order Status"}</span>
            </Link>
            <Link
              href="/"
              className="inline-flex items-center gap-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 font-bold text-xs px-5 py-3 rounded-xl transition"
            >
              <Home className="w-4 h-4" />
              <span>{bn ? "হোমপেজে ফিরে যান" : "Return to Store"}</span>
            </Link>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
