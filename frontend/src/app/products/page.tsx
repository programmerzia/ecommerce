"use client";

import React, { useState, useMemo, useEffect, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { Filter, SlidersHorizontal, ArrowUpDown } from "lucide-react";
import { Navbar } from "@/components/layout/Navbar";
import { CategoryNav } from "@/components/layout/CategoryNav";
import { Footer } from "@/components/layout/Footer";
import { CartDrawer } from "@/components/commerce/CartDrawer";
import { WhatsAppButton } from "@/components/layout/WhatsAppButton";
import { ProductCard } from "@/components/commerce/ProductCard";
import { ProductFilters } from "@/components/commerce/ProductFilters";
import { useLocale } from "@/context/LocaleContext";
import { MOCK_PRODUCTS } from "@/data/mock-products";
import { filterProducts } from "@/lib/catalog";

function CatalogContent() {
  const { language } = useLocale();
  const searchParams = useSearchParams();

  const initialQuery = searchParams.get("q") || "";
  const initialCategory = searchParams.get("category") || null;

  const [searchQuery, setSearchQuery] = useState(initialQuery);
  const [selectedCategory, setSelectedCategory] = useState<string | null>(initialCategory);
  const [selectedBrand, setSelectedBrand] = useState<string | null>(null);
  const [inStockOnly, setInStockOnly] = useState(false);
  const [maxPrice, setMaxPrice] = useState(200000);
  const [sortBy, setSortBy] = useState<"featured" | "price-asc" | "price-desc" | "rating">("featured");
  const [mobileFilterOpen, setMobileFilterOpen] = useState(false);

  // Sync URL query params when navigating between categories/searches while on /products
  useEffect(() => {
    setSearchQuery(searchParams.get("q") || "");
    setSelectedCategory(searchParams.get("category") || null);
  }, [searchParams]);

  // Collect unique brands
  const brands = useMemo(() => {
    return Array.from(new Set(MOCK_PRODUCTS.map((p) => p.brand))).sort();
  }, []);

  // Filtered products list via shared catalog helper
  const filteredProducts = useMemo(() => {
    return filterProducts(MOCK_PRODUCTS, {
      query: searchQuery,
      category: selectedCategory,
      brand: selectedBrand,
      inStockOnly,
      maxPrice,
      sortBy,
    });
  }, [searchQuery, selectedCategory, selectedBrand, inStockOnly, maxPrice, sortBy]);

  const handleResetFilters = () => {
    setSelectedCategory(null);
    setSelectedBrand(null);
    setInStockOnly(false);
    setMaxPrice(200000);
    setSearchQuery("");
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors">
      <Navbar />
      <CategoryNav />

      <main className="store-container py-6 flex-1">
        {/* Breadcrumb & Header */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-6">
          <div>
            <h1 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white tracking-tight">
              {language === "bn" ? "সকল পণ্যসম্ভার" : "All Products Catalog"}
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              {language === "bn"
                ? `মোট ${filteredProducts.length}টি পণ্য প্রদর্শিত হচ্ছে`
                : `Showing ${filteredProducts.length} premium products nationwide`}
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
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as any)}
                className="bg-transparent text-slate-800 dark:text-slate-200 font-semibold text-xs outline-none cursor-pointer"
              >
                <option value="featured" className="dark:bg-slate-900 text-slate-900 dark:text-white">{language === "bn" ? "বাছাইকৃত সেরা" : "Featured"}</option>
                <option value="price-asc" className="dark:bg-slate-900 text-slate-900 dark:text-white">{language === "bn" ? "দাম: কম থেকে বেশি" : "Price: Low to High"}</option>
                <option value="price-desc" className="dark:bg-slate-900 text-slate-900 dark:text-white">{language === "bn" ? "দাম: বেশি থেকে কম" : "Price: High to Low"}</option>
                <option value="rating" className="dark:bg-slate-900 text-slate-900 dark:text-white">{language === "bn" ? "সর্বোচ্চ রেটিং" : "Customer Rating"}</option>
              </select>
            </div>
          </div>
        </div>

        {/* Main Grid: Sidebar + Products */}
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
          {/* Desktop Filter Sidebar */}
          <aside className="hidden lg:block bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-subtle h-fit sticky top-28 transition-colors">
            <ProductFilters
              selectedCategory={selectedCategory}
              onSelectCategory={setSelectedCategory}
              selectedBrand={selectedBrand}
              onSelectBrand={setSelectedBrand}
              brands={brands}
              inStockOnly={inStockOnly}
              onToggleInStock={setInStockOnly}
              maxPrice={maxPrice}
              onMaxPriceChange={setMaxPrice}
              onReset={handleResetFilters}
            />
          </aside>

          {/* Product Cards Grid */}
          <div className="lg:col-span-3">
            {filteredProducts.length === 0 ? (
              <div className="bg-white dark:bg-slate-900 rounded-2xl p-12 text-center border border-slate-200 dark:border-slate-800 space-y-3 transition-colors">
                <p className="text-base font-bold text-slate-800 dark:text-white">
                  {language === "bn" ? "কোন পণ্য পাওয়া যায়নি" : "No matching products found"}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
                  {language === "bn"
                    ? "আপনার ফিল্টারের শর্ত শিথিল করুন অথবা রিসেট বাটনে ক্লিক করুন।"
                    : "Try broadening your filters or reset to view all available products."}
                </p>
                <button
                  onClick={handleResetFilters}
                  className="bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs px-4 py-2 rounded-lg transition"
                >
                  {language === "bn" ? "ফিল্টার রিসেট করুন" : "Reset Filters"}
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3.5 sm:gap-4">
                {filteredProducts.map((product) => (
                  <ProductCard key={product.id} product={product} />
                ))}
              </div>
            )}
          </div>
        </div>
      </main>

      {/* Mobile Filter Modal */}
      {mobileFilterOpen && (
        <div className="fixed inset-0 z-50 overflow-hidden lg:hidden">
          <div
            onClick={() => setMobileFilterOpen(false)}
            className="absolute inset-0 bg-slate-950/60 backdrop-blur-sm"
          />
          <div className="fixed inset-y-0 right-0 max-w-full flex pl-10">
            <div className="w-screen max-w-xs bg-white dark:bg-slate-900 p-5 shadow-2xl flex flex-col overflow-y-auto border-l border-slate-200 dark:border-slate-800">
              <ProductFilters
                selectedCategory={selectedCategory}
                onSelectCategory={setSelectedCategory}
                selectedBrand={selectedBrand}
                onSelectBrand={setSelectedBrand}
                brands={brands}
                inStockOnly={inStockOnly}
                onToggleInStock={setInStockOnly}
                maxPrice={maxPrice}
                onMaxPriceChange={setMaxPrice}
                onReset={handleResetFilters}
                isMobileModal={true}
                onCloseMobile={() => setMobileFilterOpen(false)}
              />
            </div>
          </div>
        </div>
      )}

      <CartDrawer />
      <WhatsAppButton />
      <Footer />
    </div>
  );
}

export default function CatalogPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-sm font-semibold text-slate-500">Loading catalog...</div>}>
      <CatalogContent />
    </Suspense>
  );
}
