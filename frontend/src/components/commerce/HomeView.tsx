"use client";

import React, { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { ArrowRight, Sparkles, TrendingUp, LayoutGrid } from "lucide-react";
import { StoreShell } from "@/components/layout/StoreShell";
import { TrustBar } from "@/components/layout/TrustBar";
import { HeroBanner } from "@/components/commerce/HeroBanner";
import { CouponOffersSection } from "@/components/commerce/CouponOffersSection";
import { FlashSaleSection } from "@/components/commerce/FlashSaleSection";
import { CategoryGrid } from "@/components/commerce/CategoryGrid";
import { BrandStoresStrip } from "@/components/commerce/BrandStoresStrip";
import { ProductCard } from "@/components/commerce/ProductCard";
import { useLocale } from "@/context/LocaleContext";
import { ProductGridSkeleton } from "@/components/commerce/ProductGridSkeleton";
import { useToast } from "@/components/common/ToastProvider";
import { catalog, cardImage, localized, type ApiCategoryNode, type ApiProductCard, type CatalogQuery } from "@/lib/api/catalog";
import { formatMoney } from "@/lib/api/money";
import type { SerializedApiError } from "@/lib/api/errors";
import { ErrorState } from "@/components/common/ErrorState";

/** The data the home page needs, fetched on the server (cached 60 s) by app/page.tsx. */
export interface HomeData {
  categories: ApiCategoryNode[];
  /** Product counts of the top-level categories (list facets), keyed by category slug. */
  categoryCounts: Record<string, number>;
  flashDeals: ApiProductCard[];
  /** Editorial "bento" blocks: a fixed title and link, products from one category. */
  bento: { titleEn: string; titleBn: string; categorySlug: string; items: ApiProductCard[] }[];
  featured: ApiProductCard[];
  bestSellers: ApiProductCard[];
  everything: { items: ApiProductCard[]; total: number };
  /** A read that failed: its section shows an error panel with the request id instead of products. */
  errors: { featured?: SerializedApiError; bestSellers?: SerializedApiError; everything?: SerializedApiError; flashDeals?: SerializedApiError };
}

const COLLECTION_PAGE_SIZE = 12;
const query = (category?: string): CatalogQuery => ({ category, brands: [], attrs: {}, perPage: COLLECTION_PAGE_SIZE });

export function HomeView({ data }: { data: HomeData }) {
  const { language } = useLocale();
  const toast = useToast();
  const [selectedCollection, setSelectedCollection] = useState("all");
  const [collectionProducts, setCollectionProducts] = useState<ApiProductCard[]>(data.featured);
  const [collectionLoading, setCollectionLoading] = useState(false);

  // "All" is the server-rendered list; a category tab asks the API for that category's best products
  const selectCollection = (id: string) => {
    setSelectedCollection(id);
    if (id === "all") {
      setCollectionProducts(data.featured);
      return;
    }
    setCollectionLoading(true);
    catalog
      .products(query(id))
      .then((r) => setCollectionProducts(r.items))
      .catch((e) => {
        toast.error(e);
        setCollectionProducts([]);
      })
      .finally(() => setCollectionLoading(false));
  };

  const collectionTabs = [
    { id: "all", labelEn: "All Collections", labelBn: "সব পণ্য" },
    ...data.categories.slice(0, 7).map((c) => ({ id: c.slug, labelEn: c.name_en, labelBn: c.name_bn })),
  ];

  const featuredProducts = collectionProducts;
  const bestSellers = data.bestSellers;
  const bentoClusters = data.bento
    .filter((cluster) => cluster.items.length > 0)
    .map((cluster) => ({ ...cluster, link: `/products?category=${cluster.categorySlug}` }));

  return (
    <StoreShell mainClassName="store-container flex-1" mobileNav>
      <>
        {/* Asymmetric Pickaboo/Arogga Hero & Quick Service Strip */}
        <HeroBanner />

        {/* Collectible Discount Coupons & Special Offers Strip */}
        <CouponOffersSection />

        {/* Live Flash Sale (6-Column Dense Grid) */}
        <FlashSaleSection products={data.flashDeals} error={data.errors.flashDeals} />

        {/* Amazon/Flipkart-Style 2x2 Departmental Bento Blocks */}
        <section className="my-8 grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-5">
          {bentoClusters.map((cluster, idx) => (
            <div
              key={idx}
              className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-4 sm:p-5 shadow-subtle flex flex-col"
            >
              <div className="flex items-center justify-between mb-3.5">
                <h3 className="text-base font-black text-slate-900 dark:text-white tracking-tight">
                  {language === "bn" ? cluster.titleBn : cluster.titleEn}
                </h3>
                <Link
                  href={cluster.link}
                  className="text-xs font-bold text-emerald-600 dark:text-emerald-400 hover:underline flex items-center gap-0.5 shrink-0"
                >
                  <span>{language === "bn" ? "সব দেখুন" : "See more"}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
              <div className="grid grid-cols-2 gap-3 flex-1">
                {cluster.items.map((item) => (
                  <Link
                    key={item.id}
                    href={`/products/${item.slug}`}
                    className="group block rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-100 dark:border-slate-800/80 p-2 hover:border-emerald-300 dark:hover:border-emerald-700 transition"
                  >
                    <div className="relative aspect-square rounded-lg overflow-hidden bg-white dark:bg-slate-900 mb-2">
                      <Image
                        src={cardImage(item)}
                        alt={item.name_en}
                        fill
                        sizes="(max-width: 768px) 40vw, 180px"
                        className="object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                      {item.discount_percent > 0 && (
                        <span className="absolute top-1.5 left-1.5 bg-rose-600 text-white text-[9px] font-extrabold px-1.5 py-0.5 rounded">
                          -{item.discount_percent}%
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] font-bold text-slate-800 dark:text-slate-200 line-clamp-1 group-hover:text-emerald-600 dark:group-hover:text-emerald-400">
                      {localized(item, language)}
                    </p>
                    <p className="text-xs font-mono font-black text-emerald-600 dark:text-emerald-400 mt-0.5">
                      {formatMoney(item.selling_price, language)}
                    </p>
                  </Link>
                ))}
              </div>
            </div>
          ))}
        </section>

        {/* Category Visual Grid */}
        <CategoryGrid categories={data.categories} counts={data.categoryCounts} />

        {/* Official Brand Stores Strip */}
        <BrandStoresStrip />

        {/* Featured Collections Section (Up to 12 products in 6-col grid) */}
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
              <span>{language === "bn" ? "সবগুলো দেখুন" : "View All Catalog"}</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          {/* Interactive Arogga-Style Collection Filter Pills */}
          <div className="flex items-center gap-2 overflow-x-auto pb-3 mb-4 no-scrollbar">
            {collectionTabs.map((tab) => {
              const active = selectedCollection === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => selectCollection(tab.id)}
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

          {data.errors.featured ? (
            <ErrorState error={data.errors.featured} />
          ) : collectionLoading ? (
            <ProductGridSkeleton count={6} />
          ) : featuredProducts.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400 py-8 text-center">
              {language === "bn" ? "এই বিভাগে এখনও কোন পণ্য নেই।" : "No products in this collection yet."}
            </p>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3.5 sm:gap-4">
              {featuredProducts.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          )}
        </section>

        {/* 4 Pillars Trust Bar */}
        <TrustBar />

        {/* Trending Best Sellers (6-Col) */}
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

          {data.errors.bestSellers ? (
            <ErrorState error={data.errors.bestSellers} />
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3.5 sm:gap-4">
              {bestSellers.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          )}
        </section>

        {/* Just For You: Full Marketplace Discovery Feed (All 20 Products) */}
        <section className="my-10">
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-2.5">
              <div className="p-2.5 bg-amber-100 dark:bg-amber-950/60 rounded-xl text-amber-700 dark:text-amber-300">
                <LayoutGrid className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white tracking-tight">
                    {language === "bn" ? "আপনার জন্য সকল পণ্য" : "Just For You — All Products"}
                  </h2>
                  <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded-full bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                    {data.everything.total}
                  </span>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {language === "bn" ? "এক নজরে সম্পূর্ণ কালেকশন ব্রাউজ করুন" : "Explore our complete store catalog in one view"}
                </p>
              </div>
            </div>

            <Link
              href="/products"
              className="text-xs sm:text-sm font-bold text-emerald-600 dark:text-emerald-400 hover:text-emerald-700 dark:hover:text-emerald-300 flex items-center gap-1 transition"
            >
              <span>{language === "bn" ? "ফিল্টার ও সার্চ করুন" : "Filter & Sort"}</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          {data.errors.everything ? (
            <ErrorState error={data.errors.everything} />
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3.5 sm:gap-4">
              {data.everything.items.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          )}
        </section>
      </>
    </StoreShell>
  );
}
