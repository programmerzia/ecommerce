"use client";

import React from "react";
import Link from "next/link";
import { ShieldCheck, ArrowRight, Store } from "lucide-react";
import { useLocale } from "@/context/LocaleContext";

const OFFICIAL_BRANDS = [
  { name: "Samsung", tagEn: "Official Mobile & TV", tagBn: "অফিসিয়াল মোবাইল", badge: "Authorized" },
  { name: "Apple", tagEn: "iPhone, Mac & iPad", tagBn: "আইফোন ও ম্যাকবুক", badge: "1-Yr Warranty" },
  { name: "Sony", tagEn: "Audio & Headphones", tagBn: "হেডফোন ও অডিও", badge: "Official" },
  { name: "Keychron", tagEn: "Mechanical Keyboards", tagBn: "মেকানিক্যাল কিবোর্ড", badge: "Verified" },
  { name: "Aarong", tagEn: "Handloom & Lifestyle", tagBn: "তাঁত ও ফ্যাশন", badge: "Authentic" },
  { name: "Anker", tagEn: "Power & Fast Chargers", tagBn: "চার্জার ও পাওয়ার", badge: "18M Warranty" },
];

export function BrandStoresStrip() {
  const { language } = useLocale();

  return (
    <section className="my-10">
      <div className="flex items-center justify-between mb-5">
        <div className="flex items-center gap-2.5">
          <div className="p-2.5 bg-indigo-100 dark:bg-indigo-950/60 rounded-xl text-indigo-600 dark:text-indigo-400">
            <Store className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white tracking-tight">
              {language === "bn" ? "আমাদের অনুমোদিত ব্র্যান্ডসমূহ" : "Authorized Brands We Carry"}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {language === "bn"
                ? "সরাসরি অনুমোদিত পরিবেশক থেকে সংগৃহীত ১০০% অরিজিনাল পণ্য"
                : "100% genuine products sourced from official brand distributors with warranty"}
            </p>
          </div>
        </div>

        <Link
          href="/products"
          className="text-xs sm:text-sm font-bold text-emerald-600 dark:text-emerald-400 hover:text-emerald-700 dark:hover:text-emerald-300 flex items-center gap-1 transition"
        >
          <span>{language === "bn" ? "সব ব্র্যান্ড" : "All Brands"}</span>
          <ArrowRight className="w-4 h-4" />
        </Link>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 sm:gap-4">
        {OFFICIAL_BRANDS.map((brand) => (
          <Link
            key={brand.name}
            href={`/products?q=${encodeURIComponent(brand.name)}`}
            className="group bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 hover:border-emerald-400 dark:hover:border-emerald-600 rounded-2xl p-4 flex flex-col items-center text-center shadow-subtle hover:shadow-card transition-all duration-200"
          >
            <div className="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-slate-800 group-hover:bg-emerald-50 dark:group-hover:bg-emerald-950/60 flex items-center justify-center font-black text-lg text-slate-800 dark:text-white group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition mb-2.5">
              {brand.name.slice(0, 2).toUpperCase()}
            </div>
            <div className="flex items-center gap-1">
              <span className="font-extrabold text-sm text-slate-900 dark:text-white group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition">
                {brand.name}
              </span>
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-1">
              {language === "bn" ? brand.tagBn : brand.tagEn}
            </p>
            <span className="mt-2.5 text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
              {brand.badge}
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}
