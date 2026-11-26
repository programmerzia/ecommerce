"use client";

import React, { useState, useMemo } from "react";
import { Percent, Flame, Sparkles, Tag } from "lucide-react";
import { StoreShell } from "@/components/layout/StoreShell";
import { CouponOffersSection } from "@/components/commerce/CouponOffersSection";
import { ProductCard } from "@/components/commerce/ProductCard";
import { ErrorState } from "@/components/common/ErrorState";
import { takaToPoisha } from "@/lib/api/money";
import type { ApiProductCard } from "@/lib/api/catalog";
import type { SerializedApiError } from "@/lib/api/errors";
import { useLocale } from "@/context/LocaleContext";

/** Price cap of the "Under ৳5,000" pill, compared with the API price (integer poisha). */
const UNDER_5K = takaToPoisha(5000);

/** Products on sale, fetched by app/offers/page.tsx (cached 60 s). The pills narrow that list in the browser. */
export function OffersView({ products, error }: { products: ApiProductCard[]; error?: SerializedApiError }) {
  const { language } = useLocale();
  const [filterMode, setFilterMode] = useState<"all" | "20plus" | "15plus" | "under5k">("all");

  const discountedProducts = useMemo(() => {
    return products
      .filter((p) => p.discount_percent > 0)
      .filter((p) => {
        if (filterMode === "20plus") return p.discount_percent >= 20;
        if (filterMode === "15plus") return p.discount_percent >= 15;
        if (filterMode === "under5k") return p.selling_price.amount <= UNDER_5K;
        return true;
      })
      .sort((a, b) => b.discount_percent - a.discount_percent);
  }, [filterMode, products]);

  return (
    <StoreShell mainClassName="w-full px-4 sm:px-6 lg:px-8 py-6 flex-1 space-y-6" mobileNav>
      <>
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

          {error ? (
            <ErrorState error={error} />
          ) : discountedProducts.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400 py-8 text-center">
              {language === "bn" ? "এই মুহূর্তে কোন ছাড়ের পণ্য নেই।" : "No discounted products match right now."}
            </p>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3.5 sm:gap-4">
              {discountedProducts.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          )}
        </section>
      </>
    </StoreShell>
  );
}
