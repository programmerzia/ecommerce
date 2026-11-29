"use client";

/**
 * The SEO tab of the product form: title and description in English and Bangla, each with a length counter, and a preview of the
 * search result. Empty fields fall back to the product's name and short text (what the storefront does), and the preview shows that.
 * Counters: green within what search results show (60 / 160 characters), amber past that (cut off in results), red past what the API takes.
 */

import React from "react";
import { SEO_DESCRIPTION_MAX, SEO_DESCRIPTION_SHOWN, SEO_TITLE_MAX, SEO_TITLE_SHOWN, seoCounterState, seoPreview, type SeoCounterState } from "@/lib/api";
import { FieldError, inputClass, labelClass } from "./ui";

const STATE_CLASS: Record<SeoCounterState, string> = {
  empty: "text-slate-400",
  good: "text-emerald-600 dark:text-emerald-400",
  long: "text-amber-600 dark:text-amber-400",
  over: "text-rose-600 dark:text-rose-400",
};

export function Counter({ length, shown, max, testId }: { length: number; shown: number; max: number; testId?: string }) {
  const state = seoCounterState(length, shown, max);
  return (
    <span className={`text-[11px] font-mono ${STATE_CLASS[state]}`} data-state={state} data-testid={testId}>
      {length} / {shown}
      {length > shown && length <= max ? " (cut off in results)" : ""}
      {length > max ? ` (API limit ${max})` : ""}
    </span>
  );
}

export interface SeoValues {
  metaTitleEn: string;
  metaTitleBn: string;
  metaDescriptionEn: string;
  metaDescriptionBn: string;
}

export function ProductSeoFields({
  values,
  onChange,
  errors,
  product,
  slug,
}: {
  values: SeoValues;
  onChange: (key: keyof SeoValues, value: string) => void;
  errors: Record<string, string>;
  /** Used for the fallback text in the preview. */
  product: { nameEn: string; nameBn: string; descriptionEn: string; descriptionBn: string };
  slug: string;
}) {
  const previews = [
    { lang: "English", ...seoPreview({ seoTitle: values.metaTitleEn, name: product.nameEn, seoDescription: values.metaDescriptionEn, fallbackDescription: product.descriptionEn }) },
    { lang: "বাংলা", ...seoPreview({ seoTitle: values.metaTitleBn, name: product.nameBn, seoDescription: values.metaDescriptionBn, fallbackDescription: product.descriptionBn }) },
  ];

  const field = (id: string, label: string, key: keyof SeoValues, error: string | undefined, shown: number, max: number, multiline: boolean) => (
    <div>
      <div className="flex items-center justify-between">
        <label className={labelClass} htmlFor={id}>{label}</label>
        <Counter length={values[key].trim().length} shown={shown} max={max} testId={`${id}-counter`} />
      </div>
      {multiline ? (
        <textarea id={id} rows={3} value={values[key]} onChange={(e) => onChange(key, e.target.value)} className={inputClass} />
      ) : (
        <input id={id} type="text" value={values[key]} onChange={(e) => onChange(key, e.target.value)} className={inputClass} />
      )}
      <FieldError message={error} />
    </div>
  );

  return (
    <div className="space-y-4" data-testid="seo-fields">
      <p className="text-[11px] text-slate-500 dark:text-slate-400">Leave a field empty to use the product name and short text. Titles up to {SEO_TITLE_SHOWN} and descriptions up to {SEO_DESCRIPTION_SHOWN} characters show in full in search results.</p>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {field("seo-title-en", "SEO title (English)", "metaTitleEn", errors.meta_title_en, SEO_TITLE_SHOWN, SEO_TITLE_MAX, false)}
        {field("seo-title-bn", "SEO title (বাংলা)", "metaTitleBn", errors.meta_title_bn, SEO_TITLE_SHOWN, SEO_TITLE_MAX, false)}
        {field("seo-desc-en", "SEO description (English)", "metaDescriptionEn", errors.meta_description_en, SEO_DESCRIPTION_SHOWN, SEO_DESCRIPTION_MAX, true)}
        {field("seo-desc-bn", "SEO description (বাংলা)", "metaDescriptionBn", errors.meta_description_bn, SEO_DESCRIPTION_SHOWN, SEO_DESCRIPTION_MAX, true)}
      </div>

      <div className="space-y-2">
        <p className="font-bold text-slate-700 dark:text-slate-300">Search result preview</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {previews.map((p) => (
            <div key={p.lang} className="bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl p-3" data-testid="seo-preview">
              <p className="text-[10px] uppercase font-bold text-slate-400 mb-1">{p.lang}</p>
              <p className="text-[11px] text-slate-500 truncate">/products/{slug || "your-product"}</p>
              <p className="text-sm font-semibold text-blue-700 dark:text-blue-400 leading-snug">{p.title || "Product title"}</p>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-snug">{p.description || "No description yet."}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
