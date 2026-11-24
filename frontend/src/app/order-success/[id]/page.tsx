"use client";

import React, { use } from "react";
import Link from "next/link";
import { CheckCircle2, Package, Printer, ArrowRight, Home, PhoneCall } from "lucide-react";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { useOrders } from "@/context/OrderContext";
import { useLocale } from "@/context/LocaleContext";
import { formatPrice } from "@/lib/formatters";
import { InvoiceView } from "@/components/tracking/InvoiceView";

export default function OrderSuccessPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const resolvedParams = use(params);
  const { getOrderById } = useOrders();
  const { language } = useLocale();

  const order = getOrderById(resolvedParams.id);

  if (!order) {
    return (
      <div className="min-h-screen flex flex-col bg-slate-50">
        <Navbar />
        <main className="max-w-md mx-auto my-16 p-8 bg-white rounded-2xl border border-slate-200 text-center space-y-4">
          <p className="font-bold text-slate-800">Order not found.</p>
          <Link href="/" className="text-emerald-600 text-xs font-bold underline">
            Return to Homepage
          </Link>
        </main>
        <Footer />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <Navbar />

      <main className="max-w-4xl mx-auto px-4 sm:px-6 w-full py-10 flex-1 space-y-8">
        {/* Success Card Banner */}
        <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center space-y-4 shadow-subtle">
          <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto animate-in zoom-in-75">
            <CheckCircle2 className="w-10 h-10" />
          </div>

          <div>
            <span className="text-xs font-bold text-emerald-600 uppercase tracking-wider">
              {language === "bn" ? "অর্ডারটি সফল হয়েছে" : "Order Successfully Confirmed"}
            </span>
            <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight mt-1">
              {language === "bn" ? "ধন্যবাদ! আপনার অর্ডারটি গ্রহণ করা হয়েছে।" : "Thank You For Your Order!"}
            </h1>
            <p className="text-xs text-slate-500 max-w-md mx-auto mt-1.5">
              {language === "bn"
                ? `অর্ডার আইডি #${order.orderNumber} এর বিবরণ আপনার মোবাইল নম্বরে এসএমএস এর মাধ্যমে পাঠানো হয়েছে।`
                : `A confirmation SMS has been dispatched to +880 ${order.customerPhone.replace(/^0+/, "")}.`}
            </p>
          </div>

          {/* Key Facts Summary Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 max-w-xl mx-auto pt-2 text-xs">
            <div className="bg-slate-50 p-3 rounded-xl border border-slate-200">
              <span className="text-[10px] text-slate-400 uppercase font-semibold block">Order Number</span>
              <span className="font-mono font-bold text-slate-900">{order.orderNumber}</span>
            </div>
            <div className="bg-slate-50 p-3 rounded-xl border border-slate-200">
              <span className="text-[10px] text-slate-400 uppercase font-semibold block">Payment</span>
              <span className="font-bold text-slate-900 uppercase">{order.paymentMethod}</span>
            </div>
            <div className="bg-slate-50 p-3 rounded-xl border border-slate-200">
              <span className="text-[10px] text-slate-400 uppercase font-semibold block">Total Amount</span>
              <span className="font-mono font-bold text-emerald-600">{formatPrice(order.grandTotal, language)}</span>
            </div>
            <div className="bg-slate-50 p-3 rounded-xl border border-slate-200">
              <span className="text-[10px] text-slate-400 uppercase font-semibold block">Delivery Area</span>
              <span className="font-bold text-slate-900 truncate">{order.address.district}</span>
            </div>
          </div>

          {/* Action CTAs */}
          <div className="flex flex-wrap items-center justify-center gap-3 pt-3">
            <Link
              href={`/track-order?order=${order.orderNumber}&phone=${order.customerPhone}`}
              className="inline-flex items-center gap-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs px-5 py-3 rounded-xl transition shadow-sm active:scale-95"
            >
              <Package className="w-4 h-4" />
              <span>{language === "bn" ? "অর্ডার ট্র্যাক করুন" : "Track Order Status"}</span>
            </Link>

            <Link
              href="/"
              className="inline-flex items-center gap-2 bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs px-5 py-3 rounded-xl transition"
            >
              <Home className="w-4 h-4" />
              <span>{language === "bn" ? "হোমপেজে ফিরে যান" : "Return to Store"}</span>
            </Link>
          </div>
        </div>

        {/* Invoice View Section */}
        <div>
          <h2 className="text-base font-bold text-slate-900 mb-3 flex items-center gap-2">
            <Printer className="w-4 h-4 text-emerald-600" />
            <span>Computerized Tax Invoice</span>
          </h2>
          <InvoiceView order={order} />
        </div>
      </main>

      <Footer />
    </div>
  );
}
