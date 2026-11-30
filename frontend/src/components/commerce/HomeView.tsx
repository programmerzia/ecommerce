"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight, Sparkles, TrendingUp, LayoutGrid, Clock } from "lucide-react";
import { StoreShell } from "@/components/layout/StoreShell";
import { TrustBar } from "@/components/layout/TrustBar";
import { HeroBanner } from "@/components/commerce/HeroBanner";
import { CouponOffersSection } from "@/components/commerce/CouponOffersSection";
import { FlashSaleSection } from "@/components/commerce/FlashSaleSection";
import { CategoryGrid } from "@/components/commerce/CategoryGrid";
import { ProductCard } from "@/components/commerce/ProductCard";
import { useLocale } from "@/context/LocaleContext";
import { pickLanguage, type HomeFeed, type HomeSection } from "@/lib/api/cms";
import type { ApiProductCard } from "@/lib/api/catalog";
import type { SerializedApiError } from "@/lib/api/errors";
import { ErrorState } from "@/components/common/ErrorState";

/** The data the home page needs, fetched on the server (cached 60 s) by app/page.tsx. */
export interface HomeData {
  /** `GET /home`: banners, the staff-managed sections and the featured categories. Null when the read failed. */
  feed: HomeFeed | null;
  feedError?: SerializedApiError;
  /** Product counts of the top-level categories (list facets), keyed by category slug. */
  categoryCounts: Record<string, number>;
  flashDeals: ApiProductCard[];
  /** Shelves shown only while staff have not created any home section. */
  fallback: { featured: ApiProductCard[]; bestSellers: ApiProductCard[] };
  everything: { items: ApiProductCard[]; total: number };
  /** A read that failed: its block shows an error panel with the request id instead of products. */
  errors: { fallback?: SerializedApiError; everything?: SerializedApiError; flashDeals?: SerializedApiError };
}

const GRID = "grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3.5 sm:gap-4";

const SECTION_ICON: Record<string, { icon: typeof Sparkles; box: string }> = {
  featured: { icon: Sparkles, box: "bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300" },
  new_arrivals: { icon: Clock, box: "bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300" },
  best_selling: { icon: TrendingUp, box: "bg-blue-100 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300" },
};
const DEFAULT_ICON = { icon: LayoutGrid, box: "bg-indigo-100 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300" };

/** Where a section's "view all" goes: the listing that matches it as closely as the catalogue's filters allow. */
export function sectionLink(section: Pick<HomeSection, "type" | "products">): string {
  switch (section.type) {
    case "new_arrivals":
      return "/products?sort=newest";
    case "best_selling":
      return "/products?sort=best_selling";
    case "category_products": {
      const slug = section.products?.[0]?.category?.slug;
      return slug ? `/products?category=${slug}` : "/products";
    }
    default:
      return "/products";
  }
}

function ProductShelf({ title, subtitle, link, icon, products }: { title: string; subtitle?: string; link: string; icon: { icon: typeof Sparkles; box: string }; products: ApiProductCard[] }) {
  const { language } = useLocale();
  const Icon = icon.icon;
  return (
    <section className="my-10" data-testid="home-section">
      <div className="flex items-center justify-between mb-6 gap-4">
        <div className="flex items-center gap-2.5">
          <div className={`p-2.5 rounded-xl ${icon.box}`}>
            <Icon className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white tracking-tight">{title}</h2>
            {subtitle && <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{subtitle}</p>}
          </div>
        </div>
        <Link href={link} className="text-xs sm:text-sm font-bold text-emerald-600 dark:text-emerald-400 hover:text-emerald-700 dark:hover:text-emerald-300 flex items-center gap-1 transition shrink-0">
          <span>{language === "bn" ? "সবগুলো দেখুন" : "View All"}</span>
          <ArrowRight className="w-4 h-4" />
        </Link>
      </div>
      <div className={GRID}>
        {products.map((product) => (
          <ProductCard key={product.id} product={product} />
        ))}
      </div>
    </section>
  );
}

export function HomeView({ data }: { data: HomeData }) {
  const { language } = useLocale();
  const feed = data.feed;
  const sections = feed?.sections ?? [];

  return (
    <StoreShell mainClassName="store-container flex-1" mobileNav>
      <>
        {/* Hero, promo cards and service strip: staff-managed banners, with a neutral built-in fallback */}
        <HeroBanner hero={feed?.banners.hero ?? []} promo={feed?.banners.promo ?? []} strip={feed?.banners.strip ?? []} />

        {data.feedError && <ErrorState error={data.feedError} />}

        {/* Collectible Discount Coupons & Special Offers Strip */}
        <CouponOffersSection />

        {/* Live Flash Sale (6-Column Dense Grid) */}
        <FlashSaleSection products={data.flashDeals} error={data.errors.flashDeals} />

        {/* Featured categories (the top-level categories staff keep active) */}
        {feed && !sections.some((s) => s.type === "category_grid") && <CategoryGrid categories={feed.featured_categories} counts={data.categoryCounts} />}

        {/* Staff-managed sections, in their display order */}
        {sections.map((section, index) => {
          const title = pickLanguage(section.title_en, section.title_bn, language);
          return (
            <React.Fragment key={section.id}>
              {section.type === "category_grid" ? (
                <CategoryGrid categories={section.categories ?? []} counts={data.categoryCounts} title={{ en: section.title_en, bn: section.title_bn }} limit={12} />
              ) : (
                <ProductShelf title={title} link={sectionLink(section)} icon={SECTION_ICON[section.type] ?? DEFAULT_ICON} products={section.products ?? []} />
              )}
              {index === 0 && <TrustBar />}
            </React.Fragment>
          );
        })}

        {/* Until staff create a section: the default shelves */}
        {sections.length === 0 && (
          <>
            {data.errors.fallback ? (
              <ErrorState error={data.errors.fallback} />
            ) : (
              <>
                {data.fallback.featured.length > 0 && (
                  <ProductShelf
                    title={language === "bn" ? "সেরা নির্বাচিত পণ্য" : "Featured Collections"}
                    subtitle={language === "bn" ? "অফিসিয়াল ওয়ারেন্টি ও ১০০% আসল নিশ্চয়তা" : "Handpicked authentic items with nationwide warranty"}
                    link="/products"
                    icon={SECTION_ICON.featured}
                    products={data.fallback.featured}
                  />
                )}
                <TrustBar />
                {data.fallback.bestSellers.length > 0 && (
                  <ProductShelf
                    title={language === "bn" ? "সবচেয়ে বেশি বিক্রিত" : "Trending Best Sellers"}
                    link="/products?sort=best_selling"
                    icon={SECTION_ICON.best_selling}
                    products={data.fallback.bestSellers}
                  />
                )}
              </>
            )}
          </>
        )}

        {/* Just For You: the full discovery feed */}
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

            <Link href="/products" className="text-xs sm:text-sm font-bold text-emerald-600 dark:text-emerald-400 hover:text-emerald-700 dark:hover:text-emerald-300 flex items-center gap-1 transition">
              <span>{language === "bn" ? "ফিল্টার ও সার্চ করুন" : "Filter & Sort"}</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          {data.errors.everything ? (
            <ErrorState error={data.errors.everything} />
          ) : (
            <div className={GRID}>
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
