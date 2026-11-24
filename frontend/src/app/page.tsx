"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight, Sparkles, TrendingUp, Flame } from "lucide-react";
import { Navbar } from "@/components/layout/Navbar";
import { CategoryNav } from "@/components/layout/CategoryNav";
import { TrustBar } from "@/components/layout/TrustBar";
import { Footer } from "@/components/layout/Footer";
import { WhatsAppButton } from "@/components/layout/WhatsAppButton";
import { HeroBanner } from "@/components/commerce/HeroBanner";
import { FlashSaleSection } from "@/components/commerce/FlashSaleSection";
import { CategoryGrid } from "@/components/commerce/CategoryGrid";
import { ProductCard } from "@/components/commerce/ProductCard";
import { CartDrawer } from "@/components/commerce/CartDrawer";
import { useLocale } from "@/context/LocaleContext";
import { MOCK_PRODUCTS } from "@/data/mock-products";

export default function HomePage() {
  const { language } = useLocale();

  const featuredProducts = MOCK_PRODUCTS.filter((p) => p.featured);
  const bestSellers = MOCK_PRODUCTS.slice(2, 6);

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors duration-200">
      <Navbar />
      <CategoryNav />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 w-full flex-1">
        {/* Hero Banner Carousel */}
        <HeroBanner />

        {/* Live Flash Sale with Ticking Timer */}
        <FlashSaleSection />

        {/* Category Visual Grid */}
        <CategoryGrid />

        {/* Featured Products Section */}
        <section className="my-10">
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-2.5">
              <div className="p-2.5 bg-emerald-100 dark:bg-emerald-950/60 rounded-xl text-emerald-700 dark:text-emerald-300">
                <Sparkles className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white tracking-tight">
                  {language === "bn" ? "সেরা নির্বাচিত পণ্য" : "Featured Products"}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {language === "bn" ? "অফিসিয়াল ওয়ারেন্টি ও ১০০% আসল নিশ্চয়তা" : "Handpicked authentic items with nationwide warranty"}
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

          <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6">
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

          <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6">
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
    </div>
  );
}
