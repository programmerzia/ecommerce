"use client";

import React, { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  Smartphone,
  Headphones,
  Shirt,
  ShoppingBag,
  Laptop,
  Coffee,
  Briefcase,
  Flame,
  LayoutGrid,
  ChevronDown,
  ChevronRight,
  ArrowRight,
  ShieldCheck,
  Ticket,
} from "lucide-react";
import { useLocale } from "@/context/LocaleContext";
import { useBrands, useCategories, useProducts } from "@/lib/use-catalog";
import { cardImage, localized, type ApiCategoryNode, type CatalogQuery } from "@/lib/api/catalog";
import { formatMoney } from "@/lib/api/money";

// The API has no category icons: the existing icon set is assigned in order (decorative only)
const ICONS = [Smartphone, Headphones, Shirt, ShoppingBag, Laptop, Coffee, Briefcase];
const iconFor = (index: number) => {
  const Icon = ICONS[index % ICONS.length];
  return <Icon className="w-4 h-4" />;
};

const spotlightQuery = (slug: string): CatalogQuery => ({ category: slug, brands: [], attrs: {}, perPage: 1 });

export function CategoryNav() {
  const { language, t } = useLocale();
  const [megaOpen, setMegaOpen] = useState(false);
  const [activeCatId, setActiveCatId] = useState<number | null>(null);

  const { data: tree, loading } = useCategories();
  const { data: brands } = useBrands();
  const categories: ApiCategoryNode[] = tree ?? [];

  const activeIndex = Math.max(0, categories.findIndex((c) => c.id === activeCatId));
  const activeCategory = categories[activeIndex];
  const spotlight = useProducts(megaOpen && activeCategory ? spotlightQuery(activeCategory.slug) : null, `spotlight:${activeCategory?.slug ?? ""}`);
  const spotlightProduct = spotlight.data?.items[0];

  return (
    <nav
      onMouseLeave={() => setMegaOpen(false)}
      className="bg-white dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800/80 transition-colors duration-200 relative z-30"
    >
      {/* Desktop MegaMenu Bar */}
      <div className="store-container hidden md:block">
        <div className="flex items-center justify-between">
          {/* Mega Dropdown Trigger */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setMegaOpen((prev) => !prev)}
              onMouseEnter={() => setMegaOpen(true)}
              className={`flex items-center gap-2.5 px-4 py-2.5 font-bold text-sm transition rounded-t-xl ${
                megaOpen
                  ? "bg-emerald-600 text-white"
                  : "bg-slate-100 dark:bg-slate-900 hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-900 dark:text-white"
              }`}
            >
              <LayoutGrid className={`w-4 h-4 ${megaOpen ? "text-white" : "text-emerald-600 dark:text-emerald-400"}`} />
              <span>{t("categories")}</span>
              <ChevronDown className={`w-3.5 h-3.5 transition-transform ${megaOpen ? "rotate-180" : ""}`} />
            </button>
          </div>

          {/* Quick Category Links Strip (Hovering opens MegaMenu on that category!) */}
          <div className="flex items-center space-x-1 lg:space-x-2 overflow-x-auto py-1">
            {loading && categories.length === 0 && [0, 1, 2, 3, 4, 5].map((i) => (
              <span key={i} className="h-7 w-24 rounded-xl bg-slate-100 dark:bg-slate-900 animate-pulse" />
            ))}
            {categories.slice(0, 6).map((cat, index) => {
              const isHoverActive = megaOpen && activeCategory?.id === cat.id;
              return (
                <Link
                  key={cat.id}
                  href={`/products?category=${cat.slug}`}
                  onMouseEnter={() => {
                    setActiveCatId(cat.id);
                    setMegaOpen(true);
                  }}
                  onClick={() => setMegaOpen(false)}
                  className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs lg:text-sm font-semibold transition whitespace-nowrap ${
                    isHoverActive
                      ? "text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/50"
                      : "text-slate-600 dark:text-slate-400 hover:text-emerald-700 dark:hover:text-emerald-400 hover:bg-slate-50 dark:hover:bg-slate-900"
                  }`}
                >
                  <span className={isHoverActive ? "text-emerald-600 dark:text-emerald-400" : "text-slate-400 dark:text-slate-500"}>
                    {iconFor(index)}
                  </span>
                  <span>{localized(cat, language)}</span>
                </Link>
              );
            })}
          </div>

          {/* Special Offers & Flash Deals Accent Links */}
          <div className="flex items-center gap-2 shrink-0">
            <Link
              href="/offers"
              className="flex items-center gap-1.5 bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60 font-extrabold text-xs px-3 py-1.5 rounded-full transition whitespace-nowrap"
            >
              <Ticket className="w-3.5 h-3.5" />
              <span>{language === "bn" ? "অফার ও কুপন" : "Offers & Coupons"}</span>
            </Link>

            <Link
              href="/#flash-sale"
              className="flex items-center gap-1.5 bg-gradient-to-r from-red-600 to-amber-500 text-white font-extrabold text-xs uppercase tracking-wider px-3.5 py-1.5 rounded-full shadow-sm hover:opacity-95 transition whitespace-nowrap active:scale-95"
            >
              <Flame className="w-3.5 h-3.5 animate-bounce" />
              <span>{t("flashSale")}</span>
            </Link>
          </div>
        </div>

        {/* Full-Width 3-Pane Pickaboo/Arogga MegaMenu Panel */}
        {megaOpen && activeCategory && (
          <div className="absolute left-0 right-0 top-full bg-white dark:bg-slate-900 border-b border-t border-slate-200 dark:border-slate-800 shadow-2xl z-40 animate-in fade-in duration-150">
            <div className="store-container py-5">
              <div className="grid grid-cols-12 gap-6">
                {/* Pane 1: Main Categories List */}
                <div className="col-span-3 border-r border-slate-100 dark:border-slate-800 pr-4 space-y-1">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 px-3 mb-2">
                    {language === "bn" ? "সকল বিভাগ" : "All Departments"}
                  </p>
                  {categories.map((cat, index) => {
                    const active = activeCategory.id === cat.id;
                    return (
                      <Link
                        key={cat.id}
                        href={`/products?category=${cat.slug}`}
                        onMouseEnter={() => setActiveCatId(cat.id)}
                        onClick={() => setMegaOpen(false)}
                        className={`flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-bold transition ${
                          active
                            ? "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300"
                            : "text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/60"
                        }`}
                      >
                        <div className="flex items-center gap-2.5">
                          <span className={active ? "text-emerald-600 dark:text-emerald-400" : "text-slate-400"}>
                            {iconFor(index)}
                          </span>
                          <span>{localized(cat, language)}</span>
                        </div>
                        <ChevronRight className={`w-3.5 h-3.5 ${active ? "text-emerald-600" : "text-slate-300 dark:text-slate-600"}`} />
                      </Link>
                    );
                  })}
                </div>

                {/* Pane 2: Subcategories & Official Brands */}
                <div className="col-span-6 space-y-5 px-2">
                  <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2.5">
                    <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
                      <span className="text-emerald-600 dark:text-emerald-400">{iconFor(activeIndex)}</span>
                      <span>{localized(activeCategory, language)}</span>
                    </h3>
                    <Link
                      href={`/products?category=${activeCategory.slug}`}
                      onClick={() => setMegaOpen(false)}
                      className="text-xs font-bold text-emerald-600 dark:text-emerald-400 hover:underline flex items-center gap-1"
                    >
                      <span>{language === "bn" ? "সব দেখুন" : "Shop All"}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>

                  {/* 2-Column Subcategories */}
                  <div className="grid grid-cols-2 gap-2.5">
                    {activeCategory.children.map((sub) => (
                      <Link
                        key={sub.id}
                        href={`/products?category=${sub.slug}`}
                        onClick={() => setMegaOpen(false)}
                        className="flex items-center gap-2 p-2 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800/60 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:text-emerald-600 dark:hover:text-emerald-400 transition group"
                      >
                        <span className="w-1.5 h-1.5 rounded-full bg-slate-300 dark:bg-slate-600 group-hover:bg-emerald-500 transition" />
                        <span>{localized(sub, language)}</span>
                      </Link>
                    ))}
                  </div>

                  {/* Top Brands in Category */}
                  <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-2.5 flex items-center gap-1">
                      <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
                      {language === "bn" ? "জনপ্রিয় অফিশিয়াল ব্র্যান্ড" : "Popular Official Brands"}
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {(brands ?? []).map((brand) => (
                        <Link
                          key={brand.id}
                          href={`/products?brand=${brand.slug}`}
                          onClick={() => setMegaOpen(false)}
                          className="px-3 py-1.5 rounded-full bg-slate-100 dark:bg-slate-800 hover:bg-emerald-600 dark:hover:bg-emerald-500 text-slate-700 dark:text-slate-200 hover:text-white dark:hover:text-slate-950 text-xs font-bold transition"
                        >
                          {localized(brand, language)}
                        </Link>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Pane 3: Featured Product Spotlight Card */}
                <div className="col-span-3">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-2">
                    {language === "bn" ? "সেরা ডিল" : "Category Spotlight"}
                  </p>
                  {!spotlightProduct ? (
                    <div className="aspect-[4/3] rounded-2xl bg-slate-100 dark:bg-slate-800 animate-pulse" />
                  ) : (
                  <Link
                    href={`/products/${spotlightProduct.slug}`}
                    onClick={() => setMegaOpen(false)}
                    className="block rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 overflow-hidden hover:border-emerald-400 dark:hover:border-emerald-600 transition group"
                  >
                    <div className="relative aspect-[4/3] bg-white dark:bg-slate-900 overflow-hidden">
                      <Image
                        src={cardImage(spotlightProduct)}
                        alt={spotlightProduct.name_en}
                        fill
                        className="object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                      {spotlightProduct.discount_percent > 0 && (
                        <span className="absolute top-2 left-2 bg-rose-600 text-white text-[10px] font-extrabold px-2 py-0.5 rounded-md">
                          -{spotlightProduct.discount_percent}%
                        </span>
                      )}
                    </div>
                    <div className="p-3 space-y-1">
                      <p className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400 uppercase">
                        {spotlightProduct.brand ? localized(spotlightProduct.brand, language) : ""}
                      </p>
                      <p className="text-xs font-bold text-slate-900 dark:text-white line-clamp-2 group-hover:text-emerald-600 dark:group-hover:text-emerald-400">
                        {localized(spotlightProduct, language)}
                      </p>
                      <p className="font-mono font-black text-sm text-emerald-600 dark:text-emerald-400 pt-1">
                        {formatMoney(spotlightProduct.selling_price, language)}
                      </p>
                    </div>
                  </Link>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Mobile Horizontal Quick Category Strip */}
      <div className="md:hidden flex items-center gap-2 overflow-x-auto px-4 py-2 no-scrollbar">
        {categories.map((cat, index) => (
          <Link
            key={cat.id}
            href={`/products?category=${cat.slug}`}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-slate-100 dark:bg-slate-900 text-slate-700 dark:text-slate-300 border border-slate-200/80 dark:border-slate-800 text-xs font-bold whitespace-nowrap shrink-0"
          >
            <span className="text-emerald-600 dark:text-emerald-400">{iconFor(index)}</span>
            <span>{localized(cat, language)}</span>
          </Link>
        ))}
      </div>
    </nav>
  );
}
