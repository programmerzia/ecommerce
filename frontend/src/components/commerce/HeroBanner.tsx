"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import { ChevronLeft, ChevronRight, Sparkles, Shield, ArrowRight, CreditCard, Zap, Truck } from "lucide-react";
import { useLocale } from "@/context/LocaleContext";

const SLIDES = [
  {
    id: 1,
    tagEn: "OFFICIAL LAUNCH IN BANGLADESH",
    tagBn: "বাংলাদেশে অফিসিয়াল উন্মোচন",
    titleEn: "Samsung Galaxy S24 Ultra & Flagship Gadgets",
    titleBn: "স্যামসাং গ্যালাক্সি এস২৪ আল্ট্রা ও ফ্ল্যাগশিপ গ্যাজেট",
    descEn: "Titanium design, 200MP camera, 1-Year Official Warranty with zero-cost EMI & instant bKash cashback.",
    descBn: "টাইটানিয়াম ডিজাইন, ২০০ মেগাপিক্সেল ক্যামেরা, অফিসিয়াল ওয়ারেন্টি ও সহজ কিস্তি সুবিধা।",
    ctaEn: "Shop Galaxy Series",
    ctaBn: "গ্যালাক্সি সিরিজ দেখুন",
    link: "/products/samsung-galaxy-s24-ultra-5g",
    bgGradient: "from-slate-950 via-slate-900 to-emerald-950",
    image: "https://images.unsplash.com/photo-1610945265064-0e34e5519bbf?auto=format&fit=crop&w=1000&q=80",
    badge: "1-Yr Official Warranty",
  },
  {
    id: 2,
    tagEn: "HANDLOOM HERITAGE COLLECTION",
    tagBn: "ঐতিহ্যবাহী তাঁত শিল্প কালেকশন",
    titleEn: "Authentic Dhakai Jamdani & Silk Sarees",
    titleBn: "খাঁটি ঢাকাই জামদানি ও সিল্ক শাড়ির সম্ভার",
    descEn: "Directly sourced from Narayanganj weavers. Pure cotton 84-count threads with matching unstitched blouse piece.",
    descBn: "রূপগঞ্জের তাঁতিদের হাতে বোনা খাঁটি সুতি জামদানি। প্রতিটি পণ্যে ১০০% সত্যতার নিশ্চয়তা।",
    ctaEn: "Explore Handloom",
    ctaBn: "তাঁতের শাড়ি দেখুন",
    link: "/products/traditional-dhakai-handloom-jamdani-saree",
    bgGradient: "from-slate-950 via-slate-900 to-indigo-950",
    image: "https://images.unsplash.com/photo-1610030469983-98e550d6193c?auto=format&fit=crop&w=1000&q=80",
    badge: "Crafted by Artisans",
  },
  {
    id: 3,
    tagEn: "NATIONWIDE PROMO CODE: FREESHIP",
    tagBn: "সারাদেশে প্রোমোকোড: FREESHIP",
    titleEn: "Free Delivery Across All 64 Districts",
    titleBn: "সারাদেশের ৬৪ জেলায় সম্পূর্ণ ফ্রি ডেলিভারি",
    descEn: "Order above ৳2,500 and enjoy zero shipping charges. Fast courier transit via Steadfast and Pathao.",
    descBn: "২,৫০০ টাকার অধিক অর্ডারে ডেলিভারি চার্জ সম্পূর্ণ ফ্রি। বিশ্বস্ত কুরিয়ারে দ্রুত ডেলিভারি।",
    ctaEn: "Browse Catalog",
    ctaBn: "পণ্য ব্রাউজ করুন",
    link: "/products",
    bgGradient: "from-slate-950 via-slate-900 to-teal-950",
    image: "https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=1000&q=80",
    badge: "Limited Period Offer",
  },
];

export function HeroBanner() {
  const { language } = useLocale();
  const [currentSlide, setCurrentSlide] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentSlide((prev) => (prev + 1) % SLIDES.length);
    }, 6000);
    return () => clearInterval(timer);
  }, []);

  const slide = SLIDES[currentSlide];

  return (
    <section className="my-4 sm:my-6 space-y-4">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Left 8-col Main Hero Carousel */}
        <div className="lg:col-span-8 relative overflow-hidden rounded-3xl bg-slate-950 text-white shadow-card border border-slate-800/80 flex items-center">
          <div className={`absolute inset-0 bg-gradient-to-r ${slide.bgGradient} opacity-95 transition-all duration-700`} />

          <div className="relative w-full px-6 py-10 sm:px-10 sm:py-12">
            <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
              {/* Text Content */}
              <div className="md:col-span-7 space-y-3.5 sm:space-y-4">
                <div className="inline-flex items-center gap-2 bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 px-3 py-1 rounded-full text-[11px] font-bold tracking-wider uppercase">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>{language === "bn" ? slide.tagBn : slide.tagEn}</span>
                </div>

                <h1 className="text-2xl sm:text-3xl lg:text-4xl font-black text-white leading-tight tracking-tight">
                  {language === "bn" ? slide.titleBn : slide.titleEn}
                </h1>

                <p className="text-slate-300 text-xs sm:text-sm leading-relaxed max-w-lg">
                  {language === "bn" ? slide.descBn : slide.descEn}
                </p>

                <div className="flex flex-wrap items-center gap-2.5 pt-1">
                  <Link
                    href={slide.link}
                    className="inline-flex items-center gap-2 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold px-5 py-2.5 rounded-full text-xs sm:text-sm transition shadow-md hover:shadow-emerald-500/20 active:scale-95"
                  >
                    <span>{language === "bn" ? slide.ctaBn : slide.ctaEn}</span>
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                  <div className="flex items-center gap-1.5 text-[11px] text-slate-300 bg-white/5 border border-white/10 px-3 py-2.5 rounded-full font-medium backdrop-blur-sm">
                    <Shield className="w-3.5 h-3.5 text-emerald-400" />
                    <span>{slide.badge}</span>
                  </div>
                </div>
              </div>

              {/* Hero Image Showcase */}
              <div className="md:col-span-5 relative flex justify-center">
                <div className="relative w-full max-w-[260px] aspect-[4/3] rounded-2xl overflow-hidden border border-white/15 shadow-2xl bg-slate-900">
                  <Image
                    src={slide.image}
                    alt={slide.titleEn}
                    fill
                    priority
                    className="object-cover transition-opacity duration-500"
                    sizes="(max-width: 768px) 100vw, 300px"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-950/70 via-transparent to-transparent" />
                </div>
              </div>
            </div>
          </div>

          {/* Slide Navigation Arrows */}
          <button
            onClick={() => setCurrentSlide((prev) => (prev - 1 + SLIDES.length) % SLIDES.length)}
            className="absolute left-3 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-slate-900/60 hover:bg-slate-900 text-white backdrop-blur-md border border-white/10 flex items-center justify-center transition active:scale-90"
            aria-label="Previous slide"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          <button
            onClick={() => setCurrentSlide((prev) => (prev + 1) % SLIDES.length)}
            className="absolute right-3 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-slate-900/60 hover:bg-slate-900 text-white backdrop-blur-md border border-white/10 flex items-center justify-center transition active:scale-90"
            aria-label="Next slide"
          >
            <ChevronRight className="w-4 h-4" />
          </button>

          {/* Slide Dots Indicator */}
          <div className="absolute bottom-3.5 left-1/2 -translate-x-1/2 flex items-center space-x-1.5">
            {SLIDES.map((_, idx) => (
              <button
                key={idx}
                onClick={() => setCurrentSlide(idx)}
                className={`h-1.5 rounded-full transition-all duration-300 ${
                  idx === currentSlide ? "w-6 bg-emerald-400" : "w-1.5 bg-white/40"
                }`}
                aria-label={`Slide ${idx + 1}`}
              />
            ))}
          </div>
        </div>

        {/* Right 4-col Stacked Side Promo Cards (Pickaboo + Arogga Style) */}
        <div className="lg:col-span-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-4">
          {/* Promo 1: 0% EMI Tech Offer */}
          <Link
            href="/products?category=smartphones"
            className="group relative overflow-hidden rounded-2xl bg-gradient-to-br from-slate-900 to-slate-800 dark:from-slate-900 dark:to-slate-950 border border-slate-800 p-5 flex flex-col justify-between shadow-subtle hover:shadow-card transition"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1.5">
                <span className="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-blue-500/20 text-blue-300 border border-blue-400/30">
                  <CreditCard className="w-3 h-3" /> 0% EMI Plan
                </span>
                <h3 className="text-base font-extrabold text-white group-hover:text-emerald-400 transition">
                  {language === "bn" ? "৩৬ মাস পর্যন্ত ০% ইএমআই" : "Up to 36 Months 0% EMI"}
                </h3>
                <p className="text-xs text-slate-300 leading-relaxed">
                  {language === "bn"
                    ? "৩০+ ব্যাংকের কার্ড ও কার্ডলেস কিস্তিতে ফ্ল্যাগশিপ ফোন কিনুন।"
                    : "Shop smartphones & laptops across 30+ partner BD banks."}
                </p>
              </div>
            </div>
            <div className="mt-3 flex items-center gap-1 text-xs font-bold text-emerald-400 group-hover:translate-x-1 transition-transform">
              <span>{language === "bn" ? "অফার দেখুন" : "Explore Tech Deals"}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </div>
          </Link>

          {/* Promo 2: Express Delivery & Festival Voucher */}
          <Link
            href="/products"
            className="group relative overflow-hidden rounded-2xl bg-gradient-to-br from-emerald-600 to-teal-700 dark:from-emerald-800 dark:to-teal-900 border border-emerald-500/40 p-5 flex flex-col justify-between shadow-subtle hover:shadow-card transition text-white"
          >
            <div className="space-y-1.5">
              <span className="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-white/20 text-white backdrop-blur-sm">
                <Zap className="w-3 h-3 fill-current" /> FastPick Express
              </span>
              <h3 className="text-base font-extrabold text-white">
                {language === "bn" ? "কোড: EID2026 — ফ্ল্যাট ১০% ছাড়" : "Use Code: EID2026 for Extra 10%"}
              </h3>
              <p className="text-xs text-emerald-50/90 leading-relaxed">
                {language === "bn"
                  ? "ঢাকায় ৩-৬ ঘণ্টায় এক্সপ্রেস ও সারা দেশে ক্যাশ অন ডেলিভারি।"
                  : "Same-day Dhaka dispatch & nationwide Steadfast/Pathao COD."}
              </p>
            </div>
            <div className="mt-3 flex items-center gap-1 text-xs font-bold text-white group-hover:translate-x-1 transition-transform">
              <span>{language === "bn" ? "এখনই অর্ডার করুন" : "Shop & Apply Code"}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </div>
          </Link>
        </div>
      </div>

      {/* Arogga & Pickaboo Quick Service Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Link
          href="/products"
          className="flex items-center gap-3 p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 hover:border-emerald-300 dark:hover:border-emerald-700 shadow-subtle transition"
        >
          <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
            <Zap className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-extrabold text-slate-900 dark:text-white truncate">
              {language === "bn" ? "ফাস্টপিক এক্সপ্রেস" : "FastPick Express"}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
              {language === "bn" ? "ঢাকায় ৩-৬ ঘণ্টায় ডেলিভারি" : "3-6 Hr Dhaka Delivery"}
            </p>
          </div>
        </Link>

        <Link
          href="/products?category=smartphones"
          className="flex items-center gap-3 p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 hover:border-blue-300 dark:hover:border-blue-700 shadow-subtle transition"
        >
          <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
            <CreditCard className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-extrabold text-slate-900 dark:text-white truncate">
              {language === "bn" ? "০% ইএমআই সুবিধা" : "0% EMI Available"}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
              {language === "bn" ? "৩০+ ব্যাংক কার্ডে কিস্তি" : "Up to 36 Months Plan"}
            </p>
          </div>
        </Link>

        <Link
          href="/products"
          className="flex items-center gap-3 p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 hover:border-amber-300 dark:hover:border-amber-700 shadow-subtle transition"
        >
          <div className="w-10 h-10 rounded-xl bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
            <Shield className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-extrabold text-slate-900 dark:text-white truncate">
              {language === "bn" ? "অফিসিয়াল ওয়ারেন্টি" : "100% Genuine Sealed"}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
              {language === "bn" ? "৭ দিনের সহজ রিটার্ন পলিসি" : "7-Day Easy Return"}
            </p>
          </div>
        </Link>

        <Link
          href="/track-order"
          className="flex items-center gap-3 p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 hover:border-teal-300 dark:hover:border-teal-700 shadow-subtle transition"
        >
          <div className="w-10 h-10 rounded-xl bg-teal-50 dark:bg-teal-950/60 text-teal-600 dark:text-teal-400 flex items-center justify-center shrink-0">
            <Truck className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-extrabold text-slate-900 dark:text-white truncate">
              {language === "bn" ? "লাইভ অর্ডার ট্র্যাকিং" : "Live Parcel Tracking"}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
              {language === "bn" ? "স্টেডফাস্ট ও পাঠাও কুরিয়ার" : "Steadfast & Pathao Hub"}
            </p>
          </div>
        </Link>
      </div>
    </section>
  );
}
