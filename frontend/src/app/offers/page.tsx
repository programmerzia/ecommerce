"use client";

import React, { useState, useMemo } from "react";
import { Percent, Flame, Sparkles, Tag } from "lucide-react";
import { Navbar } from "@/components/layout/Navbar";
import { CategoryNav } from "@/components/layout/CategoryNav";
import { Footer } from "@/components/layout/Footer";
import { MobileBottomNav } from "@/components/layout/MobileBottomNav";
import { CartDrawer } from "@/components/commerce/CartDrawer";
import { CouponOffersSection } from "@/components/commerce/CouponOffersSection";
import { ProductCard } from "@/components/commerce/ProductCard";
import { MOCK_PRODUCTS } from "@/data/mock-products";
import { useLocale } from "@/context/LocaleContext";

export default function SpecialOffersPage() {
  const { language } = useLocale();
  const [filterMode, setFilterMode] = useState<"all" | "20plus" | "15plus" | "under5k">("all");

  const discountedProducts = useMemo(() => {
    return MOCK_PRODUCTS.filter((p) => (p.discountPercent ?? 0) > 0)
      .filter((p) => {
        if (filterMode === "20plus") return (p.discountPercent ?? 0) >= 20;
        if (filterMode === "15plus") return (p.discountPercent ?? 0) >= 15;
        if (filterMode === "under5k") return p.sellingPrice <= 5000;
        return true;
      })
      .sort((a, b) => (b.discountPercent ?? 0) - (a.discountPercent ?? 0));
  }, [filterMode]);

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors duration-200 pb-16 md:pb-0">
      <Navbar />
      <CategoryNav />

      <main className="w-full px-4 sm:px-6 lg:px-8 py-6 flex-1 space-y-6">
        {/* Campaign Banner Header */}
        <div className="rounded-3xl bg-gradient-to-r from-rose-600 via-pink-600 to-amber-500 text-white p-6 sm:p-8 shadow-card relative overflow-hidden">
          <div className="relative z-10 max-w-3xl space-y-2">
            <span className="inline-flex items-center gap-1.5 bg-white/20 backdrop-blur-sm text-white text-xs font-extrabold uppercase tracking-wider px-3 py-1 rounded-full">
              <Sparkles className="w-3.5 h-3.5" />
              {language === "bn" ? "মেগা ডিসকাউন্ট ও ভাউচার হাব" : "Mega Discounts & Voucher Hub"}
            </span>
            <h1 className="text-2xl sm:text-4xl font-black tracking-tight">
              {language === "bn"
                ? "স্পেশাল অফার, কুপন এবং আজকের সেরা ছাড়"
                : "Special Offers, Promo Coupons & Hot Deals"}
            </h1>
            <p className="text-xs sm:text-sm text-rose-50/90 max-w-xl">
              {language === "bn"
                ? "এক ক্লিকেই প্রোমো কোড সংগ্রহ করুন এবং অফিসিয়াল পণ্যে সর্বোচ্চ ছাড় উপভোগ করুন।"
                : "Collect instant discount codes below and stack them with price drops across electronics, fashion, and home essentials."}
            </p>
          </div>
        </div>

        {/* Ticket-Style Collectible Vouchers */}
        <CouponOffersSection showHeaderLink={false} />

        {/* Discounted Products Grid */}
        <section className="pt-2">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5">
            <div className="flex items-center gap-2.5">
              <div className="p-2.5 bg-amber-100 dark:bg-amber-950/60 rounded-xl text-amber-600 dark:text-amber-400">
                <Percent className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-xl font-black text-slate-900 dark:text-white tracking-tight">
                  {language === "bn" ? "ডিসকাউন্টেড পণ্যসমূহ" : "Top Discounted Products"} ({discountedProducts.length})
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {language === "bn" ? "সর্বোচ্চ ছাড় অনুযায়ী সাজানো" : "Sorted by highest percentage savings"}
                </p>
              </div>
            </div>

            {/* Filter Pills */}
            <div className="flex items-center gap-2 overflow-x-auto pb-1 text-xs">
              {[
                { id: "all", en: "All Deals", bn: "সকল ডিল" },
                { id: "20plus", en: "20%+ OFF", bn: "২০%+ ছাড়" },
                { id: "15plus", en: "15%+ OFF", bn: "১৫%+ ছাড়" },
                { id: "under5k", en: "Under ৳5,000", bn: "৫,০০০ টাকার নিচে" },
              ].map((pill) => (
                <button
                  key={pill.id}
                  type="button"
                  onClick={() => setFilterMode(pill.id as typeof filterMode)}
                  className={`px-3.5 py-2 rounded-full font-bold whitespace-nowrap transition ${
                    filterMode === pill.id
                      ? "bg-rose-600 text-white shadow-sm"
                      : "bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-800 hover:border-rose-300"
                  }`}
                >
                  {language === "bn" ? pill.bn : pill.en}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3.5 sm:gap-4">
            {discountedProducts.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        </section>
      </main>

      <CartDrawer />
      <Footer />
      <MobileBottomNav />
    </div>
  );
}
