"use client";

import React from "react";
import Link from "next/link";
import Image from "next/image";
import { ArrowRight } from "lucide-react";
import { useLocale } from "@/context/LocaleContext";

const CATEGORY_TILES = [
  {
    id: "smartphones",
    nameEn: "Smartphones & Tablets",
    nameBn: "স্মার্টফোন ও গ্যাজেট",
    image: "https://images.unsplash.com/photo-1598327105666-5b89351aff97?auto=format&fit=crop&w=500&q=80",
    count: "24 items",
  },
  {
    id: "audio",
    nameEn: "Audio & Headphones",
    nameBn: "হেডফোন ও সাউন্ড",
    image: "https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=500&q=80",
    count: "48 items",
  },
  {
    id: "mens-fashion",
    nameEn: "Men's Festive Fashion",
    nameBn: "পুরুষদের ফ্যাশন ও পাঞ্জাবি",
    image: "https://images.unsplash.com/photo-1597983073493-88cd35cf93b0?auto=format&fit=crop&w=500&q=80",
    count: "85 items",
  },
  {
    id: "womens-fashion",
    nameEn: "Traditional Jamdani & Sarees",
    nameBn: "ঐতিহ্যবাহী জামদানি শাড়ি",
    image: "https://images.unsplash.com/photo-1610030469983-98e550d6193c?auto=format&fit=crop&w=500&q=80",
    count: "92 items",
  },
  {
    id: "computers",
    nameEn: "Mechanical Keyboards & PCs",
    nameBn: "কিবোর্ড ও গেমিং গিয়ার",
    image: "https://images.unsplash.com/photo-1587829741301-dc798b83add3?auto=format&fit=crop&w=500&q=80",
    count: "36 items",
  },
  {
    id: "leather",
    nameEn: "Full-Grain Leather Goods",
    nameBn: "লেদার ওয়ালেট ও এক্সেসরিজ",
    image: "https://images.unsplash.com/photo-1627123424574-724758594e93?auto=format&fit=crop&w=500&q=80",
    count: "30 items",
  },
];

export function CategoryGrid() {
  const { language } = useLocale();

  return (
    <section className="my-10">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white tracking-tight">
            {language === "bn" ? "জনপ্রিয় ক্যাটাগরি ব্রাউজ করুন" : "Browse Popular Categories"}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {language === "bn" ? "আপনার পছন্দের ক্যাটাগরি নির্বাচন করুন" : "Carefully selected premium categories for nationwide shoppers"}
          </p>
        </div>
        <Link
          href="/products"
          className="text-xs sm:text-sm font-bold text-emerald-600 dark:text-emerald-400 hover:text-emerald-700 dark:hover:text-emerald-300 flex items-center gap-1 transition"
        >
          <span>{language === "bn" ? "সবগুলো দেখুন" : "View All"}</span>
          <ArrowRight className="w-4 h-4" />
        </Link>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3 sm:gap-4">
        {CATEGORY_TILES.map((cat) => (
          <Link
            key={cat.id}
            href={`/products?category=${cat.id}`}
            className="group relative rounded-xl overflow-hidden aspect-[4/5] bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-subtle hover:shadow-card transition-all duration-300 flex flex-col justify-end p-3.5"
          >
            <Image
              src={cat.image}
              alt={cat.nameEn}
              fill
              sizes="(max-width: 768px) 50vw, (max-width: 1200px) 33vw, 16vw"
              className="object-cover group-hover:scale-110 transition-transform duration-500 opacity-80"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/40 to-transparent" />
            
            <div className="relative z-10 text-white">
              <h3 className="text-xs sm:text-sm font-bold leading-tight group-hover:text-emerald-300 transition">
                {language === "bn" ? cat.nameBn : cat.nameEn}
              </h3>
              <p className="text-[10px] text-slate-300 mt-0.5">{cat.count}</p>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}
