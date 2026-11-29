"use client";

import React, { useState, useEffect, useRef, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { Search, Package, Phone, AlertCircle, ShieldCheck, Truck, HelpCircle } from "lucide-react";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { useLocale } from "@/context/LocaleContext";
import { useAuth } from "@/context/AuthContext";
import { OrderDetailView } from "@/components/orders/OrderDetailView";
import {
  classifyOrderError,
  isPlausiblePhone,
  normalizeOrderNumber,
  orderFailureText,
  ordersApi,
  type OrderDetail,
  type OrderFailure,
} from "@/lib/api";

function TrackOrderContent() {
  const searchParams = useSearchParams();
  const { language } = useLocale();
  const { user } = useAuth();
  const bn = language === "bn";

  const [orderQuery, setOrderQuery] = useState("");
  const [phoneQuery, setPhoneQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [order, setOrder] = useState<OrderDetail | null>(null);
  // The numbers the shown order was found with: guest cancel proves ownership with them again.
  const [proof, setProof] = useState<{ orderNumber: string; phone: string } | null>(null);
  const [failure, setFailure] = useState<OrderFailure | null>(null);
  const [phoneError, setPhoneError] = useState(false);
  const request = useRef(0);

  const lookup = async (orderNum: string, phone: string) => {
    const orderNumber = normalizeOrderNumber(orderNum);
    if (!orderNumber) return;
    if (!isPlausiblePhone(phone)) {
      setPhoneError(true);
      return;
    }
    setPhoneError(false);
    const id = ++request.current;
    setLoading(true);
    setFailure(null);
    try {
      const found = await ordersApi.track(orderNumber, phone);
      if (id !== request.current) return;
      setOrder(found);
      setProof({ orderNumber, phone });
    } catch (e) {
      if (id !== request.current) return;
      setOrder(null);
      setProof(null);
      setFailure(classifyOrderError(e));
    } finally {
      if (id === request.current) setLoading(false);
    }
  };

  // ?order= prefills the number (the confirmation page links here); a ?phone= or the signed-in phone prefills the phone.
  // The search runs by itself only when both are known.
  const prefilled = useRef(false);
  useEffect(() => {
    const orderParam = searchParams.get("order");
    if (!orderParam || prefilled.current) return;
    const phoneParam = searchParams.get("phone") ?? user?.phone ?? "";
    prefilled.current = true;
    setOrderQuery(orderParam);
    if (phoneParam) {
      setPhoneQuery(phoneParam);
      void lookup(orderParam, phoneParam);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams, user]);

  // The signed-in phone can arrive after the first render.
  useEffect(() => {
    if (user?.phone) setPhoneQuery((current) => current || user.phone);
  }, [user]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    void lookup(orderQuery, phoneQuery);
  };

  const refresh = () => {
    if (proof) void lookup(proof.orderNumber, proof.phone);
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
              : "Enter your Order ID (e.g., ORD-K7M3Q9XA) and contact number to monitor fulfillment."}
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
                  placeholder="e.g. ORD-K7M3Q9XA"
                  value={orderQuery}
                  onChange={(e) => setOrderQuery(e.target.value)}
                  name="order_number"
                  className="w-full pl-10 pr-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-mono font-medium focus:outline-none focus:border-emerald-500 dark:focus:border-emerald-400 focus:bg-white dark:focus:bg-slate-900 text-slate-900 dark:text-white transition"
                  required
                />
              </div>
            </div>

            <div className="sm:col-span-4 space-y-1.5">
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                {language === "bn" ? "মোবাইল নম্বর *" : "Customer Phone *"}
              </label>
              <div className="relative">
                <Phone className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="tel"
                  placeholder="017XXXXXXXX"
                  required
                  value={phoneQuery}
                  onChange={(e) => setPhoneQuery(e.target.value)}
                  name="phone"
                  className="w-full pl-10 pr-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-medium focus:outline-none focus:border-emerald-500 dark:focus:border-emerald-400 focus:bg-white dark:focus:bg-slate-900 text-slate-900 dark:text-white transition"
                />
              </div>
            </div>

            <div className="sm:col-span-2 flex items-end">
              <button
                type="submit"
                disabled={loading}
                data-testid="track-submit"
                className="w-full bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs py-3 rounded-xl transition shadow-sm active:scale-95 disabled:opacity-60 flex items-center justify-center gap-1.5"
              >
                <Search className="w-4 h-4" />
                <span>{language === "bn" ? "খুঁজুন" : "Track"}</span>
              </button>
            </div>
          </form>

          {phoneError && (
            <p role="alert" className="mt-3 text-xs font-semibold text-red-600 dark:text-red-400">
              {bn ? "সঠিক মোবাইল নম্বর দিন (যেমন 017XXXXXXXX)।" : "Enter a valid Bangladeshi mobile number (for example 017XXXXXXXX)."}
            </p>
          )}
        </div>

        {/* Search Results Display */}
        {order && proof && (
          <OrderDetailView
            order={order}
            cancel={(reason, key) => ordersApi.cancelAsGuest(proof.orderNumber, proof.phone, reason, key)}
            onOrderChange={setOrder}
            onRefresh={refresh}
            returnAs={proof}
          />
        )}

        {failure && !order && (
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-8 text-center space-y-3 transition-colors" data-testid="track-not-found">
            <div className="w-12 h-12 bg-amber-50 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400 rounded-full flex items-center justify-center mx-auto border border-amber-200 dark:border-amber-800/60">
              <AlertCircle className="w-6 h-6" />
            </div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              {failure.kind === "not_found" ? (bn ? "কোন অর্ডার পাওয়া যায়নি" : "No Matching Order Found") : bn ? "অর্ডার দেখানো যায়নি" : "Could not load the order"}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
              {failure.kind === "not_found"
                ? bn
                  ? "অনুগ্রহ করে আপনার অর্ডার নম্বর ও অর্ডারের সময় দেওয়া মোবাইল নম্বর আবার দেখুন।"
                  : "We could not find an order matching that number and phone. Please check your confirmation message."
                : orderFailureText(failure, language)}
            </p>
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
