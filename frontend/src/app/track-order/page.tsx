"use client";

import React, { useState, useEffect, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { Search, Package, Phone, AlertCircle, ArrowRight, ShieldCheck, Truck, HelpCircle } from "lucide-react";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { useOrders } from "@/context/OrderContext";
import { useLocale } from "@/context/LocaleContext";
import { OrderProgressStepper } from "@/components/tracking/OrderProgressStepper";
import { formatPrice } from "@/lib/formatters";
import { Order } from "@/types";

function TrackOrderContent() {
  const searchParams = useSearchParams();
  const { orders } = useOrders();
  const { language } = useLocale();

  const [orderQuery, setOrderQuery] = useState("");
  const [phoneQuery, setPhoneQuery] = useState("");
  const [searched, setSearched] = useState(false);
  const [matchedOrder, setMatchedOrder] = useState<Order | null>(null);

  // Sync with searchParams on mount
  useEffect(() => {
    const orderParam = searchParams.get("order");
    const phoneParam = searchParams.get("phone");

    if (orderParam) {
      setOrderQuery(orderParam);
      if (phoneParam) {
        setPhoneQuery(phoneParam);
      }
      lookupOrder(orderParam, phoneParam || "");
    }
  }, [searchParams, orders]);

  const lookupOrder = (orderNum: string, phone: string) => {
    const cleanNum = orderNum.trim().toUpperCase().replace(/^#/, "");
    const cleanPhone = phone.trim().replace(/\D/g, "");

    const found = orders.find((ord) => {
      const matchNum =
        ord.orderNumber.toUpperCase() === cleanNum ||
        ord.id.toLowerCase() === cleanNum.toLowerCase();

      if (!matchNum) return false;

      // If phone is provided, check if it matches
      if (cleanPhone) {
        const orderPhoneClean = ord.customerPhone.replace(/\D/g, "");
        return orderPhoneClean.endsWith(cleanPhone) || cleanPhone.endsWith(orderPhoneClean);
      }
      return true;
    });

    setMatchedOrder(found || null);
    setSearched(true);
  };

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!orderQuery.trim()) return;
    lookupOrder(orderQuery, phoneQuery);
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors">
      <Navbar />

      <main className="max-w-4xl mx-auto px-4 sm:px-6 w-full py-10 flex-1 space-y-8">
        {/* Header Banner */}
        <div className="text-center space-y-2 max-w-xl mx-auto">
          <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider">
            {language === "bn" ? "রিয়েল-টাইম পার্সেল ট্র্যাকিং" : "Nationwide Consignment Tracking"}
          </span>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight">
            {language === "bn" ? "আপনার অর্ডারের বর্তমান অবস্থা দেখুন" : "Track Your Order"}
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {language === "bn"
              ? "অর্ডার কনফার্মেশনের সময় প্রাপ্ত অর্ডার নাম্বার এবং মোবাইল নম্বর দিয়ে ট্র্যাক করুন।"
              : "Enter your Order ID (e.g., ORD-94821) and contact number to monitor fulfillment."}
          </p>
        </div>

        {/* Search Input Box */}
        <div className="bg-white dark:bg-slate-900 p-6 sm:p-8 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-subtle transition-colors">
          <form onSubmit={handleSearch} className="grid grid-cols-1 sm:grid-cols-12 gap-4">
            <div className="sm:col-span-6 space-y-1.5">
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                {language === "bn" ? "অর্ডার আইডি *" : "Order Reference *"}
              </label>
              <div className="relative">
                <Package className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="e.g. ORD-94821"
                  value={orderQuery}
                  onChange={(e) => setOrderQuery(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-mono font-medium focus:outline-none focus:border-emerald-500 dark:focus:border-emerald-400 focus:bg-white dark:focus:bg-slate-900 text-slate-900 dark:text-white transition"
                  required
                />
              </div>
            </div>

            <div className="sm:col-span-4 space-y-1.5">
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                {language === "bn" ? "মোবাইল নম্বর" : "Customer Phone"}
              </label>
              <div className="relative">
                <Phone className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="tel"
                  placeholder="017XXXXXXXX"
                  value={phoneQuery}
                  onChange={(e) => setPhoneQuery(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-medium focus:outline-none focus:border-emerald-500 dark:focus:border-emerald-400 focus:bg-white dark:focus:bg-slate-900 text-slate-900 dark:text-white transition"
                />
              </div>
            </div>

            <div className="sm:col-span-2 flex items-end">
              <button
                type="submit"
                className="w-full bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs py-3 rounded-xl transition shadow-sm active:scale-95 flex items-center justify-center gap-1.5"
              >
                <Search className="w-4 h-4" />
                <span>{language === "bn" ? "খুঁজুন" : "Track"}</span>
              </button>
            </div>
          </form>

          {/* Preset hint chips */}
          <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
            <span>{language === "bn" ? "ডেমো টেস্ট ট্র্যাকিং:" : "Quick Demo Test:"}</span>
            <button
              type="button"
              onClick={() => {
                setOrderQuery("ORD-94821");
                setPhoneQuery("01711223344");
                lookupOrder("ORD-94821", "01711223344");
              }}
              className="bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 px-2.5 py-1 rounded-md font-mono font-bold transition"
            >
              ORD-94821 (Shipped)
            </button>
            <button
              type="button"
              onClick={() => {
                setOrderQuery("ORD-83920");
                setPhoneQuery("01819876543");
                lookupOrder("ORD-83920", "01819876543");
              }}
              className="bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 px-2.5 py-1 rounded-md font-mono font-bold transition"
            >
              ORD-83920 (Processing)
            </button>
          </div>
        </div>

        {/* Search Results Display */}
        {searched && (
          <div>
            {matchedOrder ? (
              <div className="space-y-6">
                {/* Visual 5-Stage Stepper Component */}
                <OrderProgressStepper order={matchedOrder} />

                {/* Shipping & Delivery Address Snapshot */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-subtle space-y-2 transition-colors">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                      {language === "bn" ? "ডেলিভারি ঠিকানা" : "Delivery Destination"}
                    </h3>
                    <p className="text-xs font-bold text-slate-800 dark:text-white">{matchedOrder.address.fullName}</p>
                    <p className="text-xs text-slate-600 dark:text-slate-300">{matchedOrder.address.streetAddress}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {matchedOrder.address.upazila}, {matchedOrder.address.district}, {matchedOrder.address.division}
                    </p>
                    <p className="text-xs font-mono font-bold text-slate-700 dark:text-slate-300 mt-2">
                      Contact: {matchedOrder.address.phone}
                    </p>
                  </div>

                  <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-subtle space-y-3 transition-colors">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                      {language === "bn" ? "পেমেন্ট ও বিলিং" : "Payment & Charges"}
                    </h3>
                    <div className="space-y-1.5 text-xs">
                      <div className="flex justify-between text-slate-600 dark:text-slate-400">
                        <span>Payment Method:</span>
                        <strong className="text-slate-900 dark:text-white uppercase">{matchedOrder.paymentMethod}</strong>
                      </div>
                      <div className="flex justify-between text-slate-600 dark:text-slate-400">
                        <span>Payment Status:</span>
                        <span className="font-bold text-emerald-600 dark:text-emerald-400">{matchedOrder.paymentStatus}</span>
                      </div>
                      <div className="flex justify-between text-slate-600 dark:text-slate-400">
                        <span>Shipping Fee:</span>
                        <span className="font-mono text-slate-900 dark:text-white">{formatPrice(matchedOrder.deliveryCharge, language)}</span>
                      </div>
                      <div className="flex justify-between text-slate-900 dark:text-white font-bold border-t border-slate-100 dark:border-slate-800 pt-1.5">
                        <span>Grand Total:</span>
                        <span className="font-mono text-emerald-600 dark:text-emerald-400 text-sm">
                          {formatPrice(matchedOrder.grandTotal, language)}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Items in this Order */}
                <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-subtle space-y-4 transition-colors">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                    {language === "bn" ? "অর্ডারের পণ্যসমূহ" : "Items in Consignment"} ({matchedOrder.items.length})
                  </h3>

                  <div className="divide-y divide-slate-100 dark:divide-slate-800">
                    {matchedOrder.items.map((item, idx) => (
                      <div key={idx} className="py-3 flex items-center justify-between gap-4 text-xs">
                        <div>
                          <p className="font-bold text-slate-900 dark:text-white">
                            {language === "bn" ? item.nameBn : item.nameEn}
                          </p>
                          <div className="flex items-center gap-3 text-slate-500 dark:text-slate-400 text-[11px] mt-0.5">
                            {item.variantLabel && <span>Variant: {item.variantLabel}</span>}
                            <span>SKU: {item.sku}</span>
                            <span>Qty: {item.quantity}</span>
                          </div>
                        </div>

                        <div className="text-right">
                          <p className="font-mono font-bold text-slate-900 dark:text-white">
                            {formatPrice(item.totalPrice, language)}
                          </p>
                          <p className="text-[10px] text-slate-400 dark:text-slate-500">
                            {formatPrice(item.unitPrice, language)} each
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-8 text-center space-y-3 transition-colors">
                <div className="w-12 h-12 bg-amber-50 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400 rounded-full flex items-center justify-center mx-auto border border-amber-200 dark:border-amber-800/60">
                  <AlertCircle className="w-6 h-6" />
                </div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  {language === "bn" ? "কোন অর্ডার পাওয়া যায়নি" : "No Matching Order Found"}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
                  {language === "bn"
                    ? "অনুগ্রহ করে আপনার অর্ডার আইডি ও মোবাইল নম্বর পুনরায় চেক করুন।"
                    : "We could not find an order matching that ID and phone number. Please check your confirmation SMS."}
                </p>
              </div>
            )}
          </div>
        )}

        {/* Nationwide Delivery FAQ Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4 text-xs">
          <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 flex items-start gap-3 transition-colors">
            <Truck className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
            <div>
              <p className="font-bold text-slate-900 dark:text-white">Dhaka City Delivery</p>
              <p className="text-slate-500 dark:text-slate-400 text-[11px]">Delivered within 24–48 hours via Pathao / Paperfly.</p>
            </div>
          </div>
          <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 flex items-start gap-3 transition-colors">
            <ShieldCheck className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
            <div>
              <p className="font-bold text-slate-900 dark:text-white">Outside Dhaka Coverage</p>
              <p className="text-slate-500 dark:text-slate-400 text-[11px]">All 64 districts delivered within 48–72 hours via Steadfast.</p>
            </div>
          </div>
          <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 flex items-start gap-3 transition-colors">
            <HelpCircle className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
            <div>
              <p className="font-bold text-slate-900 dark:text-white">Need Immediate Help?</p>
              <p className="text-slate-500 dark:text-slate-400 text-[11px]">Call support at +880 9612-000000 (9 AM - 10 PM).</p>
            </div>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}

export default function TrackOrderPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-slate-50" />}>
      <TrackOrderContent />
    </Suspense>
  );
}
