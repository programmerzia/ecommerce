"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { Flame, Clock, ArrowRight } from "lucide-react";
import { useLocale } from "@/context/LocaleContext";
import { MOCK_PRODUCTS } from "@/data/mock-products";
import { ProductCard } from "./ProductCard";

export function FlashSaleSection() {
  const { language, t } = useLocale();

  // Active countdown timer
  const [timeLeft, setTimeLeft] = useState({
    hours: 14,
    minutes: 32,
    seconds: 45,
  });

  useEffect(() => {
    const timer = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev.seconds > 0) {
          return { ...prev, seconds: prev.seconds - 1 };
        } else if (prev.minutes > 0) {
          return { ...prev, minutes: prev.minutes - 1, seconds: 59 };
        } else if (prev.hours > 0) {
          return { hours: prev.hours - 1, minutes: 59, seconds: 59 };
        }
        return { hours: 24, minutes: 0, seconds: 0 };
      });
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const flashProducts = MOCK_PRODUCTS.filter((p) => p.flashSale || (p.discountPercent && p.discountPercent >= 15));

  const format2Digits = (num: number) => String(num).padStart(2, "0");

  return (
    <section id="flash-sale" className="my-10 bg-gradient-to-br from-red-500/5 via-amber-500/5 dark:from-red-500/10 dark:via-amber-500/5 to-transparent p-5 sm:p-7 rounded-3xl border border-red-500/20 shadow-subtle transition-colors">
      {/* Header with Title and Countdown */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-6 border-b border-red-500/15">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-red-600 to-amber-500 text-white flex items-center justify-center shadow-md animate-pulse">
            <Flame className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white tracking-tight">
                {t("flashSale")}
              </h2>
              <span className="bg-red-500 text-white text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full shadow-sm animate-pulse">
                Live
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {language === "bn" ? "সীমিত সময়ের জন্য বিশেষ ছাড় ও স্টক" : "Limited stock offers ending soon"}
            </p>
          </div>
        </div>

        {/* Real-time Ticking Countdown */}
        <div className="flex items-center gap-2 bg-white dark:bg-slate-900 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm self-stretch sm:self-auto justify-center transition-colors">
          <Clock className="w-4 h-4 text-red-500" />
          <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 mr-1">
            {language === "bn" ? "বাকি সময়:" : "Ending in:"}
          </span>
          <div className="flex items-center space-x-1 font-mono font-bold text-sm text-slate-900 dark:text-white">
            <span className="bg-slate-900 dark:bg-slate-800 text-white px-2 py-1 rounded-md text-xs">{format2Digits(timeLeft.hours)}</span>
            <span>:</span>
            <span className="bg-slate-900 dark:bg-slate-800 text-white px-2 py-1 rounded-md text-xs">{format2Digits(timeLeft.minutes)}</span>
            <span>:</span>
            <span className="bg-red-600 text-white px-2 py-1 rounded-md text-xs">{format2Digits(timeLeft.seconds)}</span>
          </div>
        </div>
      </div>

      {/* Product Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3.5 sm:gap-4 pt-6">
        {flashProducts.slice(0, 6).map((product) => (
          <div key={product.id} className="flex flex-col">
            <ProductCard product={product} />
            {product.flashSaleClaimed && (
              <div className="mt-2 bg-white dark:bg-slate-900 p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 text-xs shadow-subtle transition-colors">
                <div className="flex justify-between items-center text-[10px] text-slate-500 dark:text-slate-400 font-bold mb-1">
                  <span>{language === "bn" ? "অর্ডার হয়েছে" : "Claimed"}</span>
                  <span className="text-red-600 dark:text-red-400 font-extrabold">{product.flashSaleClaimed}%</span>
                </div>
                <div className="w-full bg-slate-100 dark:bg-slate-800 rounded-full h-1.5 overflow-hidden">
                  <div
                    className="bg-gradient-to-r from-amber-500 to-red-500 h-1.5 rounded-full transition-all duration-500"
                    style={{ width: `${product.flashSaleClaimed}%` }}
                  />
                </div>
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Footer link */}
      <div className="mt-6 text-center">
        <Link
          href="/products"
          className="inline-flex items-center gap-2 text-sm font-bold text-slate-800 dark:text-slate-200 hover:text-red-600 dark:hover:text-red-400 bg-white dark:bg-slate-900 hover:bg-red-50/50 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 px-5 py-2.5 rounded-full shadow-subtle transition"
        >
          <span>{language === "bn" ? "সকল অফার ও ডিসকাউন্ট দেখুন" : "View All Flash Deals"}</span>
          <ArrowRight className="w-4 h-4" />
        </Link>
      </div>
    </section>
  );
}
