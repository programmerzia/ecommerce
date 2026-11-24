"use client";

import React from "react";
import { Filter, X, RotateCcw } from "lucide-react";
import { useLocale } from "@/context/LocaleContext";
import { CATEGORIES } from "@/data/mock-products";

interface ProductFiltersProps {
  selectedCategory: string | null;
  onSelectCategory: (cat: string | null) => void;
  selectedBrand: string | null;
  onSelectBrand: (brand: string | null) => void;
  brands: string[];
  inStockOnly: boolean;
  onToggleInStock: (val: boolean) => void;
  maxPrice: number;
  onMaxPriceChange: (val: number) => void;
  onReset: () => void;
  isMobileModal?: boolean;
  onCloseMobile?: () => void;
}

export function ProductFilters({
  selectedCategory,
  onSelectCategory,
  selectedBrand,
  onSelectBrand,
  brands,
  inStockOnly,
  onToggleInStock,
  maxPrice,
  onMaxPriceChange,
  onReset,
  isMobileModal = false,
  onCloseMobile,
}: ProductFiltersProps) {
  const { language } = useLocale();

  return (
    <div className="space-y-6">
      {/* Title */}
      <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
        <div className="flex items-center gap-2 text-slate-900 dark:text-white font-bold text-sm">
          <Filter className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          <span>{language === "bn" ? "ফিল্টার সমূহ" : "Filters"}</span>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={onReset}
            className="text-xs text-slate-500 dark:text-slate-400 hover:text-emerald-600 dark:hover:text-emerald-400 flex items-center gap-1 transition"
          >
            <RotateCcw className="w-3 h-3" />
            <span>{language === "bn" ? "রিসেট" : "Reset"}</span>
          </button>
          {isMobileModal && (
            <button onClick={onCloseMobile} className="p-1 rounded text-slate-400 dark:text-slate-500 hover:text-slate-700 dark:hover:text-white">
              <X className="w-5 h-5" />
            </button>
          )}
        </div>
      </div>

      {/* Categories Filter */}
      <div>
        <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-3">
          {language === "bn" ? "ক্যাটাগরি" : "Category"}
        </h4>
        <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
          <button
            onClick={() => onSelectCategory(null)}
            className={`w-full text-left text-xs px-2.5 py-1.5 rounded-lg transition font-medium flex items-center justify-between ${
              selectedCategory === null
                ? "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 font-bold border border-emerald-200 dark:border-emerald-800/80"
                : "text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
            }`}
          >
            <span>{language === "bn" ? "সকল ক্যাটাগরি" : "All Categories"}</span>
          </button>
          {CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              onClick={() => onSelectCategory(selectedCategory === cat.id ? null : cat.id)}
              className={`w-full text-left text-xs px-2.5 py-1.5 rounded-lg transition font-medium flex items-center justify-between ${
                selectedCategory === cat.id
                  ? "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 font-bold border border-emerald-200 dark:border-emerald-800/80"
                  : "text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              }`}
            >
              <span>{language === "bn" ? cat.nameBn : cat.nameEn}</span>
              <span className="text-[10px] text-slate-400 dark:text-slate-500 bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded-full">
                {cat.count}
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* Brand Filter */}
      <div>
        <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-3">
          {language === "bn" ? "ব্র্যান্ড" : "Brand"}
        </h4>
        <div className="space-y-1 max-h-40 overflow-y-auto pr-1">
          {brands.map((brand) => (
            <label
              key={brand}
              className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white cursor-pointer p-1 rounded hover:bg-slate-50 dark:hover:bg-slate-800 transition"
            >
              <input
                type="checkbox"
                checked={selectedBrand === brand}
                onChange={() => onSelectBrand(selectedBrand === brand ? null : brand)}
                className="w-3.5 h-3.5 rounded text-emerald-600 focus:ring-emerald-500 border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
              />
              <span className="font-medium">{brand}</span>
            </label>
          ))}
        </div>
      </div>

      {/* Price Range Slider */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            {language === "bn" ? "সর্বোচ্চ বাজেট" : "Max Price"}
          </h4>
          <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 font-mono">
            ৳ {maxPrice.toLocaleString()}
          </span>
        </div>
        <input
          type="range"
          min="1000"
          max="200000"
          step="1000"
          value={maxPrice}
          onChange={(e) => onMaxPriceChange(Number(e.target.value))}
          className="w-full accent-emerald-600 h-1.5 bg-slate-200 dark:bg-slate-700 rounded-lg cursor-pointer"
        />
        <div className="flex justify-between text-[10px] text-slate-400 dark:text-slate-500 font-mono mt-1">
          <span>৳1,000</span>
          <span>৳200,000</span>
        </div>
      </div>

      {/* In-Stock Only Toggle */}
      <div className="pt-2 border-t border-slate-200 dark:border-slate-800">
        <label className="flex items-center justify-between text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer">
          <span>{language === "bn" ? "শুধুমাত্র ইন-স্টক পণ্য" : "In Stock Only"}</span>
          <input
            type="checkbox"
            checked={inStockOnly}
            onChange={(e) => onToggleInStock(e.target.checked)}
            className="w-4 h-4 rounded text-emerald-600 focus:ring-emerald-500 border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
          />
        </label>
      </div>
    </div>
  );
}
