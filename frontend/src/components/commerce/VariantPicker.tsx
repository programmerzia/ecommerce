"use client";

import React from "react";
import { Check, AlertTriangle, ShieldCheck } from "lucide-react";
import { ProductVariant } from "@/types";
import { useLocale } from "@/context/LocaleContext";

interface VariantPickerProps {
  variants: ProductVariant[];
  selectedVariant: ProductVariant;
  onSelectVariant: (variant: ProductVariant) => void;
}

export function VariantPicker({
  variants,
  selectedVariant,
  onSelectVariant,
}: VariantPickerProps) {
  const { language } = useLocale();

  // If only 1 default variant, render simple stock and SKU badge
  if (variants.length <= 1) {
    return (
      <div className="flex items-center gap-3 text-xs text-slate-500 py-1">
        <span className="font-mono bg-slate-100 px-2.5 py-1 rounded-md">
          SKU: <strong className="text-slate-800">{selectedVariant.sku}</strong>
        </span>
        <span className="text-emerald-700 font-semibold flex items-center gap-1">
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
          {language === "bn" ? `ইন-স্টক (${selectedVariant.stock} টি অবশিষ্ট)` : `In Stock (${selectedVariant.stock} units)`}
        </span>
      </div>
    );
  }

  return (
    <div className="space-y-4 py-2 border-y border-slate-100">
      {/* Header with SKU & Stock */}
      <div className="flex items-center justify-between text-xs">
        <span className="text-slate-500 font-medium">
          {language === "bn" ? "ভ্যারিয়েন্ট নির্বাচন করুন:" : "Select Variant:"}
        </span>
        <span className="font-mono text-slate-500 bg-slate-100 px-2 py-0.5 rounded text-[11px]">
          SKU: <strong className="text-slate-800">{selectedVariant.sku}</strong>
        </span>
      </div>

      {/* Variant Pills Grid */}
      <div className="flex flex-wrap gap-2.5">
        {variants.map((v) => {
          const isSelected = v.id === selectedVariant.id;
          const label = [v.color, v.size, v.storage].filter(Boolean).join(" · ");

          return (
            <button
              key={v.id}
              onClick={() => onSelectVariant(v)}
              className={`text-xs font-semibold px-3.5 py-2 rounded-xl border transition flex items-center gap-2 ${
                isSelected
                  ? "border-emerald-600 bg-emerald-50 text-emerald-900 ring-2 ring-emerald-500/20 shadow-sm"
                  : "border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50"
              }`}
            >
              <span>{label}</span>
              {isSelected && <Check className="w-3.5 h-3.5 text-emerald-600" />}
            </button>
          );
        })}
      </div>

      {/* Stock availability indicator */}
      <div className="flex items-center gap-2 text-xs">
        {selectedVariant.stock <= 3 ? (
          <span className="text-amber-600 font-bold flex items-center gap-1 bg-amber-50 border border-amber-200 px-2.5 py-1 rounded-md">
            <AlertTriangle className="w-3.5 h-3.5" />
            {language === "bn"
              ? `সীমিত স্টক! মাত্র ${selectedVariant.stock} টি বাকি আছে`
              : `Low stock! Only ${selectedVariant.stock} units left`}
          </span>
        ) : (
          <span className="text-emerald-700 font-semibold flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-emerald-500 inline-block animate-pulse"></span>
            {language === "bn"
              ? `স্টকে আছে (${selectedVariant.stock} টি আইটেম অবিলম্বে ডেলিভারির জন্য প্রস্তুত)`
              : `In Stock (${selectedVariant.stock} units ready for immediate dispatch)`}
          </span>
        )}
      </div>
    </div>
  );
}
