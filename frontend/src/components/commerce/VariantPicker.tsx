"use client";

import React from "react";
import { Check, AlertTriangle, ShieldCheck } from "lucide-react";
import { useLocale } from "@/context/LocaleContext";
import {
  isCombinationOffered,
  isValueOffered,
  liveVariants,
  selectionOf,
  type ApiProductDetail,
  type ApiVariant,
} from "@/lib/api/catalog";

interface VariantPickerProps {
  product: Pick<ApiProductDetail, "attributes" | "variants">;
  selectedVariant: ApiVariant;
  /** Called with the attribute and value the shopper clicked; the page resolves the variant. */
  onSelectOption: (attributeId: number, valueId: number) => void;
}

/** Below this many known units the "low stock" notice shows. Only meaningful once INV-01 supplies quantities. */
const LOW_STOCK_AT = 3;

function Availability({ variant }: { variant: ApiVariant }) {
  const { language } = useLocale();
  const { in_stock, quantity } = variant.availability;

  if (!in_stock) {
    return (
      <span className="text-rose-600 font-bold flex items-center gap-1">
        <AlertTriangle className="w-3.5 h-3.5" />
        {language === "bn" ? "স্টক শেষ" : "Out of stock"}
      </span>
    );
  }
  if (quantity !== null && quantity <= LOW_STOCK_AT) {
    return (
      <span className="text-amber-600 font-bold flex items-center gap-1 bg-amber-50 border border-amber-200 px-2.5 py-1 rounded-md">
        <AlertTriangle className="w-3.5 h-3.5" />
        {language === "bn" ? `সীমিত স্টক! মাত্র ${quantity} টি বাকি আছে` : `Low stock! Only ${quantity} units left`}
      </span>
    );
  }
  return (
    <span className="text-emerald-700 font-semibold flex items-center gap-1">
      <span className="w-2 h-2 rounded-full bg-emerald-500 inline-block animate-pulse"></span>
      {quantity === null
        ? language === "bn"
          ? "স্টকে আছে"
          : "In Stock"
        : language === "bn"
          ? `স্টকে আছে (${quantity} টি আইটেম অবিলম্বে ডেলিভারির জন্য প্রস্তুত)`
          : `In Stock (${quantity} units ready for immediate dispatch)`}
    </span>
  );
}

export function VariantPicker({ product, selectedVariant, onSelectOption }: VariantPickerProps) {
  const { language } = useLocale();

  // One live variant and no choices to make: just the SKU and availability badge
  if (liveVariants(product).length <= 1 || product.attributes.length === 0) {
    return (
      <div className="flex items-center gap-3 text-xs text-slate-500 py-1">
        <span className="font-mono bg-slate-100 px-2.5 py-1 rounded-md">
          SKU: <strong className="text-slate-800">{selectedVariant.sku}</strong>
        </span>
        <Availability variant={selectedVariant} />
      </div>
    );
  }

  const selection = selectionOf(product, selectedVariant);

  return (
    <div className="space-y-4 py-2 border-y border-slate-100">
      <div className="flex items-center justify-between text-xs">
        <span className="text-slate-500 font-medium">{language === "bn" ? "ভ্যারিয়েন্ট নির্বাচন করুন:" : "Select Variant:"}</span>
        <span className="font-mono text-slate-500 bg-slate-100 px-2 py-0.5 rounded text-[11px]">
          SKU: <strong className="text-slate-800">{selectedVariant.sku}</strong>
        </span>
      </div>

      {/* One row of pills per attribute (the attribute matrix) */}
      {product.attributes.map((attribute) => (
        <div key={attribute.id} className="space-y-1.5">
          <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
            {language === "bn" && attribute.name_bn ? attribute.name_bn : attribute.name_en}
          </p>
          <div className="flex flex-wrap gap-2.5">
            {attribute.values.map((value) => {
              const isSelected = selection[attribute.id] === value.id;
              const offered = isValueOffered(product, value.id);
              const combinable = isCombinationOffered(product, selection, attribute.id, value.id);

              return (
                <button
                  key={value.id}
                  type="button"
                  disabled={!offered}
                  aria-pressed={isSelected}
                  onClick={() => onSelectOption(attribute.id, value.id)}
                  className={`text-xs font-semibold px-3.5 py-2 rounded-xl border transition flex items-center gap-2 disabled:opacity-40 disabled:cursor-not-allowed ${
                    isSelected
                      ? "border-emerald-600 bg-emerald-50 text-emerald-900 ring-2 ring-emerald-500/20 shadow-sm"
                      : combinable
                        ? "border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50"
                        : "border-dashed border-slate-200 bg-slate-50 text-slate-400 hover:border-slate-300"
                  }`}
                >
                  {value.swatch_hex && (
                    <span className="w-3.5 h-3.5 rounded-full border border-slate-300" style={{ backgroundColor: value.swatch_hex }} />
                  )}
                  <span>{language === "bn" && value.value_bn ? value.value_bn : value.value_en}</span>
                  {isSelected && <Check className="w-3.5 h-3.5 text-emerald-600" />}
                </button>
              );
            })}
          </div>
        </div>
      ))}

      <div className="flex items-center gap-2 text-xs">
        <Availability variant={selectedVariant} />
      </div>
    </div>
  );
}
