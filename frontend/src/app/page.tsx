"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowRight, Sparkles, TrendingUp } from "lucide-react";
import { Navbar } from "@/components/layout/Navbar";
import { CategoryNav } from "@/components/layout/CategoryNav";
import { TrustBar } from "@/components/layout/TrustBar";
import { Footer } from "@/components/layout/Footer";
import { WhatsAppButton } from "@/components/layout/WhatsAppButton";
import { MobileBottomNav } from "@/components/layout/MobileBottomNav";
import { HeroBanner } from "@/components/commerce/HeroBanner";
import { FlashSaleSection } from "@/components/commerce/FlashSaleSection";
import { CategoryGrid } from "@/components/commerce/CategoryGrid";
import { BrandStoresStrip } from "@/components/commerce/BrandStoresStrip";
import { ProductCard } from "@/components/commerce/ProductCard";
import { CartDrawer } from "@/components/commerce/CartDrawer";
import { useLocale } from "@/context/LocaleContext";
import { MOCK_PRODUCTS } from "@/data/mock-products";

const COLLECTION_TABS = [
  { id: "all", labelEn: "All Collections", labelBn: "সব পণ্য" },
  { id: "Smartphones", labelEn: "Smartphones", labelBn: "স্মার্টফোন" },
  { id: "Audio", labelEn: "Audio", labelBn: "অডিও" },
  { id: "Fashion & Lifestyle", labelEn: "Men's Fashion", labelBn: "পুরুষদের ফ্যাশন" },
  { id: "Women's Fashion", labelEn: "Sarees & Women", labelBn: "নারীদের ফ্যাশন" },
  { id: "Computers", labelEn: "Keyboards & PC", labelBn: "কিবোর্ড ও পিসি" },
];

export default function HomePage() {
  const { language } = useLocale();
  const [selectedCollection, setSelectedCollection] = useState("all");

  const featuredProducts =
    selectedCollection === "all"
      ? MOCK_PRODUCTS.filter((p) => p.featured)
      : MOCK_PRODUCTS.filter((p) => p.categoryEn.includes(selectedCollection));

  const bestSellers = MOCK_PRODUCTS.slice(2, 6);

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors duration-200 pb-16 md:pb-0">
      <Navbar />
      <CategoryNav />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 w-full flex-1">
        {/* Asymmetric Pickaboo/Arogga Hero & Quick Service Strip */}
        <HeroBanner />

        {/* Live Flash Sale with Ticking Timer */}
        <FlashSaleSection />

        {/* Category Visual Grid */}
        <CategoryGrid />

        {/* Official Brand Stores Strip */}
        <BrandStoresStrip />

        {/* Featured Products Section with Interactive Category Tabs */}
        <section className="my-10">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5">
            <div className="flex items-center gap-2.5">
              <div className="p-2.5 bg-emerald-100 dark:bg-emerald-950/60 rounded-xl text-emerald-700 dark:text-emerald-300">
                <Sparkles className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white tracking-tight">
                  {language === "bn" ? "সেরা নির্বাচিত পণ্য" : "Featured Collections"}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {language === "bn" ? "অফিসিয়াল ওয়ারেন্টি ও ১০০% আসল নিশ্চয়তা" : "Handpicked authentic items with nationwide warranty"}
                </p>
              </div>
            </div>

            <Link
              href="/products"
              className="text-xs sm:text-sm font-bold text-emerald-600 dark:text-emerald-400 hover:text-emerald-700 dark:hover:text-emerald-300 flex items-center gap-1 transition self-start sm:self-auto"
            >
              <span>{language === "bn" ? "সবগুলো দেখুন" : "View All"}</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          {/* Interactive Arogga-Style Collection Filter Pills */}
          <div className="flex items-center gap-2 overflow-x-auto pb-3 mb-4 no-scrollbar">
            {COLLECTION_TABS.map((tab) => {
              const active = selectedCollection === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setSelectedCollection(tab.id)}
                  className={`px-4 py-2 rounded-full text-xs font-bold whitespace-nowrap transition ${
                    active
                      ? "bg-emerald-600 dark:bg-emerald-500 text-white dark:text-slate-950 shadow-sm"
                      : "bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-800 hover:border-emerald-300 dark:hover:border-emerald-700"
                  }`}
                >
                  {language === "bn" ? tab.labelBn : tab.labelEn}
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-5">
            {featuredProducts.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        </section>

        {/* 4 Pillars Trust Bar */}
        <TrustBar />

        {/* Best Sellers Section */}
        <section className="my-10">
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-2.5">
              <div className="p-2.5 bg-blue-100 dark:bg-blue-950/60 rounded-xl text-blue-700 dark:text-blue-300">
                <TrendingUp className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white tracking-tight">
                  {language === "bn" ? "সবচেয়ে বেশি বিক্রিত" : "Trending Best Sellers"}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {language === "bn" ? "গ্রাহকদের সর্বোচ্চ পছন্দের গ্যাজেট ও লাইফস্টাইল পণ্য" : "Highest customer rated lifestyle & electronics"}
                </p>
              </div>
            </div>

            <Link
              href="/products"
              className="text-xs sm:text-sm font-bold text-emerald-600 dark:text-emerald-400 hover:text-emerald-700 dark:hover:text-emerald-300 flex items-center gap-1 transition"
            >
              <span>{language === "bn" ? "সবগুলো দেখুন" : "View All"}</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-5">
            {bestSellers.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        </section>
      </main>

      {/* Floating Interactive Elements */}
      <CartDrawer />
      <WhatsAppButton />
      <Footer />
      <MobileBottomNav />
    </div>
  );
}
