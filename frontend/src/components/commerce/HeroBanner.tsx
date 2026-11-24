"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import { ChevronLeft, ChevronRight, Sparkles, Shield, ArrowRight } from "lucide-react";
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
    <div className="relative overflow-hidden rounded-3xl bg-slate-950 text-white shadow-card my-4 sm:my-6 border border-slate-800/80">
      {/* Background with dynamic subtle gradient */}
      <div className={`absolute inset-0 bg-gradient-to-r ${slide.bgGradient} opacity-95 transition-all duration-700`} />

      <div className="relative max-w-7xl mx-auto px-6 py-12 sm:py-16 md:py-20 lg:py-24">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          {/* Text Content */}
          <div className="lg:col-span-7 space-y-4 sm:space-y-6">
            <div className="inline-flex items-center gap-2 bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 px-3 py-1 rounded-full text-xs font-bold tracking-wider uppercase">
              <Sparkles className="w-3.5 h-3.5" />
              <span>{language === "bn" ? slide.tagBn : slide.tagEn}</span>
            </div>

            <h1 className="text-2xl sm:text-4xl lg:text-5xl font-black text-white leading-tight tracking-tight">
              {language === "bn" ? slide.titleBn : slide.titleEn}
            </h1>

            <p className="text-slate-300 text-sm sm:text-base leading-relaxed max-w-xl">
              {language === "bn" ? slide.descBn : slide.descEn}
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Link
                href={slide.link}
                className="inline-flex items-center gap-2 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold px-6 py-3 rounded-full text-sm sm:text-base transition shadow-md hover:shadow-emerald-500/20 active:scale-95"
              >
                <span>{language === "bn" ? slide.ctaBn : slide.ctaEn}</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <div className="flex items-center gap-1.5 text-xs text-slate-300 bg-white/5 border border-white/10 px-3.5 py-3 rounded-full font-medium backdrop-blur-sm">
                <Shield className="w-4 h-4 text-emerald-400" />
                <span>{slide.badge}</span>
              </div>
            </div>
          </div>

          {/* Hero Image Showcase */}
          <div className="lg:col-span-5 relative flex justify-center">
            <div className="relative w-full max-w-sm aspect-[4/3] rounded-2xl overflow-hidden border border-white/15 shadow-2xl bg-slate-900">
              <Image
                src={slide.image}
                alt={slide.titleEn}
                fill
                priority
                className="object-cover transition-opacity duration-500"
                sizes="(max-width: 768px) 100vw, 400px"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-transparent to-transparent" />
            </div>
          </div>
        </div>
      </div>

      {/* Slide Navigation Arrows */}
      <button
        onClick={() => setCurrentSlide((prev) => (prev - 1 + SLIDES.length) % SLIDES.length)}
        className="absolute left-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-slate-900/60 hover:bg-slate-900 text-white backdrop-blur-md border border-white/10 flex items-center justify-center transition active:scale-90"
        aria-label="Previous slide"
      >
        <ChevronLeft className="w-5 h-5" />
      </button>

      <button
        onClick={() => setCurrentSlide((prev) => (prev + 1) % SLIDES.length)}
        className="absolute right-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-slate-900/60 hover:bg-slate-900 text-white backdrop-blur-md border border-white/10 flex items-center justify-center transition active:scale-90"
        aria-label="Next slide"
      >
        <ChevronRight className="w-5 h-5" />
      </button>

      {/* Slide Dots Indicator */}
      <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex items-center space-x-2">
        {SLIDES.map((_, idx) => (
          <button
            key={idx}
            onClick={() => setCurrentSlide(idx)}
            className={`h-2 rounded-full transition-all duration-300 ${
              idx === currentSlide ? "w-8 bg-emerald-400" : "w-2 bg-white/40"
            }`}
            aria-label={`Slide ${idx + 1}`}
          />
        ))}
      </div>
    </div>
  );
}
