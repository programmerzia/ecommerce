"use client";

import React, { useEffect, useState } from "react";
import { Filter, X, RotateCcw } from "lucide-react";
import { useLocale } from "@/context/LocaleContext";
import { localized, toggleInList, type ApiFacets, type CatalogQuery } from "@/lib/api/catalog";
import { poishaToTaka, takaToPoisha } from "@/lib/api/money";

interface ProductFiltersProps {
  query: CatalogQuery;
  /** Facets of the current result set (docs/API_CONTRACT.md §5.12): they drive every section below. */
  facets: ApiFacets;
  /** The selected category, so it stays visible even when it has no child categories. */
  currentCategory: { slug: string; name_en: string; name_bn: string } | null;
  /** Apply a changed query (the page maps it to the URL). */
  onChange: (next: CatalogQuery) => void;
  onReset: () => void;
  isMobileModal?: boolean;
  onCloseMobile?: () => void;
}

// Slider steps and fallback bounds when the facet has no prices (taka, input only; the API gets poisha)
const SLIDER_STEP_TAKA = 1000;
const FALLBACK_MAX_TAKA = 200000;

const rowBase = "w-full text-left text-xs px-2.5 py-1.5 rounded-lg transition font-medium flex items-center justify-between";
const rowActive = "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 font-bold border border-emerald-200 dark:border-emerald-800/80";
const rowIdle = "text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800";
const countPill = "text-[10px] text-slate-400 dark:text-slate-500 bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded-full";
const checkbox = "w-3.5 h-3.5 rounded text-emerald-600 focus:ring-emerald-500 border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800";
const checkRow = "flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white cursor-pointer p-1 rounded hover:bg-slate-50 dark:hover:bg-slate-800 transition";
const sectionTitle = "text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-3";

export function ProductFilters({
  query,
  facets,
  currentCategory,
  onChange,
  onReset,
  isMobileModal = false,
  onCloseMobile,
}: ProductFiltersProps) {
  const { language } = useLocale();

  const boundMinTaka = facets.price.min ? Math.floor(poishaToTaka(facets.price.min.amount) / SLIDER_STEP_TAKA) * SLIDER_STEP_TAKA : 0;
  const boundMaxTaka = facets.price.max ? Math.max(boundMinTaka + SLIDER_STEP_TAKA, Math.ceil(poishaToTaka(facets.price.max.amount) / SLIDER_STEP_TAKA) * SLIDER_STEP_TAKA) : FALLBACK_MAX_TAKA;
  const appliedMaxTaka = query.maxPrice !== undefined ? Math.min(boundMaxTaka, Math.max(boundMinTaka, poishaToTaka(query.maxPrice))) : boundMaxTaka;

  // The slider moves freely; the URL (and so the request) changes when the shopper lets go
  const [draftMax, setDraftMax] = useState(appliedMaxTaka);
  useEffect(() => setDraftMax(appliedMaxTaka), [appliedMaxTaka]);
  const commitPrice = () => {
    if (draftMax === appliedMaxTaka) return;
    onChange({ ...query, maxPrice: draftMax >= boundMaxTaka ? undefined : takaToPoisha(draftMax), page: undefined });
  };

  const selectedCategory = query.category ?? null;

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
        <h4 className={sectionTitle}>{language === "bn" ? "ক্যাটাগরি" : "Category"}</h4>
        <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
          <button
            onClick={() => onChange({ ...query, category: undefined, page: undefined })}
            className={`${rowBase} ${selectedCategory === null ? rowActive : rowIdle}`}
          >
            <span>{language === "bn" ? "সকল ক্যাটাগরি" : "All Categories"}</span>
          </button>
          {currentCategory && !facets.categories.some((c) => c.slug === currentCategory.slug) && (
            <button className={`${rowBase} ${rowActive}`} onClick={() => onChange({ ...query, category: undefined, page: undefined })}>
              <span>{localized(currentCategory, language)}</span>
            </button>
          )}
          {facets.categories.map((cat) => (
            <button
              key={cat.id}
              onClick={() => onChange({ ...query, category: selectedCategory === cat.slug ? undefined : cat.slug, page: undefined })}
              className={`${rowBase} ${selectedCategory === cat.slug ? rowActive : rowIdle}`}
            >
              <span>{localized(cat, language)}</span>
              <span className={countPill}>{cat.count}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Brand Filter */}
      {facets.brands.length > 0 && (
        <div>
          <h4 className={sectionTitle}>{language === "bn" ? "ব্র্যান্ড" : "Brand"}</h4>
          <div className="space-y-1 max-h-40 overflow-y-auto pr-1">
            {facets.brands.map((brand) => (
              <label key={brand.id} className={checkRow}>
                <input
                  type="checkbox"
                  checked={query.brands.includes(brand.slug)}
                  onChange={() => onChange({ ...query, brands: toggleInList(query.brands, brand.slug), page: undefined })}
                  className={checkbox}
                />
                <span className="font-medium flex-1">{localized(brand, language)}</span>
                <span className={countPill}>{brand.count}</span>
              </label>
            ))}
          </div>
        </div>
      )}

      {/* Attribute facets (color, size, storage ...) */}
      {facets.attributes.map((attribute) => (
        <div key={attribute.code}>
          <h4 className={sectionTitle}>{language === "bn" && attribute.name_bn ? attribute.name_bn : attribute.name_en}</h4>
          <div className="space-y-1 max-h-40 overflow-y-auto pr-1">
            {attribute.values.map((value) => (
              <label key={value.id} className={checkRow}>
                <input
                  type="checkbox"
                  checked={(query.attrs[attribute.code] ?? []).includes(value.value_en)}
                  onChange={() =>
                    onChange({
                      ...query,
                      attrs: { ...query.attrs, [attribute.code]: toggleInList(query.attrs[attribute.code] ?? [], value.value_en) },
                      page: undefined,
                    })
                  }
                  className={checkbox}
                />
                <span className="font-medium flex-1">{language === "bn" && value.value_bn ? value.value_bn : value.value_en}</span>
                <span className={countPill}>{value.count}</span>
              </label>
            ))}
          </div>
        </div>
      ))}

      {/* Price Range Slider */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            {language === "bn" ? "সর্বোচ্চ বাজেট" : "Max Price"}
          </h4>
          <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 font-mono">
            ৳ {draftMax.toLocaleString()}
          </span>
        </div>
        <input
          type="range"
          min={boundMinTaka}
          max={boundMaxTaka}
          step={SLIDER_STEP_TAKA}
          value={draftMax}
          onChange={(e) => setDraftMax(Number(e.target.value))}
          onPointerUp={commitPrice}
          onKeyUp={commitPrice}
          onBlur={commitPrice}
          aria-label={language === "bn" ? "সর্বোচ্চ বাজেট" : "Max Price"}
          className="w-full accent-emerald-600 h-1.5 bg-slate-200 dark:bg-slate-700 rounded-lg cursor-pointer"
        />
        <div className="flex justify-between text-[10px] text-slate-400 dark:text-slate-500 font-mono mt-1">
          <span>৳{boundMinTaka.toLocaleString()}</span>
          <span>৳{boundMaxTaka.toLocaleString()}</span>
        </div>
      </div>

      {/* In-Stock Only Toggle */}
      <div className="pt-2 border-t border-slate-200 dark:border-slate-800">
        <label className="flex items-center justify-between text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer">
          <span>{language === "bn" ? "শুধুমাত্র ইন-স্টক পণ্য" : "In Stock Only"}</span>
          <input
            type="checkbox"
            checked={Boolean(query.inStock)}
            onChange={(e) => onChange({ ...query, inStock: e.target.checked || undefined, page: undefined })}
            className="w-4 h-4 rounded text-emerald-600 focus:ring-emerald-500 border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
          />
        </label>
      </div>
    </div>
  );
}
