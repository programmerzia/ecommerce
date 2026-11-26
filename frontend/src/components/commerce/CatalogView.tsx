"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { SlidersHorizontal, ArrowUpDown, ChevronLeft, ChevronRight } from "lucide-react";
import { ProductCard } from "@/components/commerce/ProductCard";
import { ProductFilters } from "@/components/commerce/ProductFilters";
import { useLocale } from "@/context/LocaleContext";
import { toSearchString, type ApiProductList, type CatalogQuery, type CatalogSort } from "@/lib/api/catalog";

const SORT_OPTIONS: { value: CatalogSort; en: string; bn: string }[] = [
  { value: "popular", en: "Featured", bn: "বাছাইকৃত সেরা" },
  { value: "price_asc", en: "Price: Low to High", bn: "দাম: কম থেকে বেশি" },
  { value: "price_desc", en: "Price: High to Low", bn: "দাম: বেশি থেকে কম" },
  { value: "rating", en: "Customer Rating", bn: "সর্বোচ্চ রেটিং" },
];

const hrefFor = (query: CatalogQuery) => {
  const qs = toSearchString(query);
  return qs ? `/products?${qs}` : "/products";
};

interface CatalogViewProps {
  query: CatalogQuery;
  list: ApiProductList;
  currentCategory: { slug: string; name_en: string; name_bn: string } | null;
}

/** Listing page body. Filters and sort live in the URL: every change is a navigation, and the server renders the next result. */
export function CatalogView({ query, list, currentCategory }: CatalogViewProps) {
  const { language } = useLocale();
  const router = useRouter();
  const [mobileFilterOpen, setMobileFilterOpen] = useState(false);

  const navigate = (next: CatalogQuery) => router.push(hrefFor(next), { scroll: false });
  const handleReset = () => {
    setMobileFilterOpen(false);
    router.push("/products", { scroll: false });
  };

  const { items, meta, facets } = list;

  return (
    <>
      {/* Breadcrumb & Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white tracking-tight">
            {language === "bn" ? "সকল পণ্যসম্ভার" : "All Products Catalog"}
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {language === "bn"
              ? `মোট ${meta.total}টি পণ্য প্রদর্শিত হচ্ছে`
              : `Showing ${meta.total} premium products nationwide`}
          </p>
        </div>

        {/* Sort & Mobile Filter Toggle */}
        <div className="flex items-center gap-3 w-full sm:w-auto justify-between sm:justify-end">
          <button
            onClick={() => setMobileFilterOpen(true)}
            className="lg:hidden flex items-center gap-1.5 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 px-3.5 py-2 rounded-lg text-xs font-bold shadow-subtle"
          >
            <SlidersHorizontal className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
            <span>{language === "bn" ? "ফিল্টার" : "Filters"}</span>
          </button>

          <div className="flex items-center gap-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 px-3 py-1.5 rounded-lg text-xs shadow-subtle">
            <ArrowUpDown className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500" />
            <select
              aria-label={language === "bn" ? "সাজান" : "Sort"}
              value={query.sort ?? (query.q ? "" : "popular")}
              onChange={(e) => navigate({ ...query, sort: (e.target.value || undefined) as CatalogSort | undefined, page: undefined })}
              className="bg-transparent text-slate-800 dark:text-slate-200 font-semibold text-xs outline-none cursor-pointer"
            >
              {query.q && !query.sort && <option value="" className="dark:bg-slate-900 text-slate-900 dark:text-white">{language === "bn" ? "সেরা মিল" : "Best match"}</option>}
              {SORT_OPTIONS.map((o) => (
                <option key={o.value} value={o.value} className="dark:bg-slate-900 text-slate-900 dark:text-white">
                  {language === "bn" ? o.bn : o.en}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Main Grid: Sidebar + Products */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
        {/* Desktop Filter Sidebar */}
        <aside className="hidden lg:block bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-subtle h-fit sticky top-28 transition-colors">
          <ProductFilters query={query} facets={facets} currentCategory={currentCategory} onChange={navigate} onReset={handleReset} />
        </aside>

        {/* Product Cards Grid */}
        <div className="lg:col-span-3">
          {items.length === 0 ? (
            <div className="bg-white dark:bg-slate-900 rounded-2xl p-12 text-center border border-slate-200 dark:border-slate-800 space-y-3 transition-colors">
              <p className="text-base font-bold text-slate-800 dark:text-white">
                {language === "bn" ? "কোন পণ্য পাওয়া যায়নি" : "No matching products found"}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
                {language === "bn"
                  ? "আপনার ফিল্টারের শর্ত শিথিল করুন অথবা রিসেট বাটনে ক্লিক করুন।"
                  : "Try broadening your filters or reset to view all available products."}
              </p>
              <button
                onClick={handleReset}
                className="bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs px-4 py-2 rounded-lg transition"
              >
                {language === "bn" ? "ফিল্টার রিসেট করুন" : "Reset Filters"}
              </button>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3.5 sm:gap-4">
                {items.map((product) => (
                  <ProductCard key={product.id} product={product} />
                ))}
              </div>
              <Pagination query={query} currentPage={meta.current_page} lastPage={meta.last_page} />
            </>
          )}
        </div>
      </div>

      {/* Mobile Filter Modal */}
      {mobileFilterOpen && (
        <div className="fixed inset-0 z-50 overflow-hidden lg:hidden">
          <div onClick={() => setMobileFilterOpen(false)} className="absolute inset-0 bg-slate-950/60 backdrop-blur-sm" />
          <div className="fixed inset-y-0 right-0 max-w-full flex pl-10">
            <div className="w-screen max-w-xs bg-white dark:bg-slate-900 p-5 shadow-2xl flex flex-col overflow-y-auto border-l border-slate-200 dark:border-slate-800">
              <ProductFilters
                query={query}
                facets={facets}
                currentCategory={currentCategory}
                onChange={(next) => {
                  setMobileFilterOpen(false);
                  navigate(next);
                }}
                onReset={handleReset}
                isMobileModal={true}
                onCloseMobile={() => setMobileFilterOpen(false)}
              />
            </div>
          </div>
        </div>
      )}
    </>
  );
}

/** Numbered pages around the current one; plain links so each page is crawlable and cacheable. */
function Pagination({ query, currentPage, lastPage }: { query: CatalogQuery; currentPage: number; lastPage: number }) {
  const { language } = useLocale();
  if (lastPage <= 1) return null;

  const pages = Array.from(new Set([1, currentPage - 1, currentPage, currentPage + 1, lastPage])).filter((p) => p >= 1 && p <= lastPage).sort((a, b) => a - b);
  const link = (page: number) => hrefFor({ ...query, page: page > 1 ? page : undefined });
  const btn = "min-w-9 h-9 px-2.5 rounded-lg border text-xs font-bold flex items-center justify-center transition";

  return (
    <nav aria-label="Pagination" className="mt-8 flex items-center justify-center gap-1.5">
      {currentPage > 1 && (
        <Link href={link(currentPage - 1)} scroll={false} aria-label={language === "bn" ? "আগের পাতা" : "Previous page"} className={`${btn} border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:border-emerald-400`}>
          <ChevronLeft className="w-4 h-4" />
        </Link>
      )}
      {pages.map((page, i) => (
        <React.Fragment key={page}>
          {i > 0 && page - pages[i - 1] > 1 && <span className="text-slate-400 text-xs px-1">…</span>}
          <Link
            href={link(page)}
            scroll={false}
            aria-current={page === currentPage ? "page" : undefined}
            className={`${btn} ${
              page === currentPage
                ? "bg-emerald-600 border-emerald-600 text-white"
                : "border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:border-emerald-400"
            }`}
          >
            {page}
          </Link>
        </React.Fragment>
      ))}
      {currentPage < lastPage && (
        <Link href={link(currentPage + 1)} scroll={false} aria-label={language === "bn" ? "পরের পাতা" : "Next page"} className={`${btn} border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:border-emerald-400`}>
          <ChevronRight className="w-4 h-4" />
        </Link>
      )}
    </nav>
  );
}
