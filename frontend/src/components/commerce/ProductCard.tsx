"use client";

import React from "react";
import Link from "next/link";
import { Star, ShoppingCart, Eye } from "lucide-react";
import { Product } from "@/types";
import { useLocale } from "@/context/LocaleContext";
import { useCart } from "@/context/CartContext";
import { formatPrice } from "@/lib/formatters";

interface ProductCardProps {
  product: Product;
}

export function ProductCard({ product }: ProductCardProps) {
  const { language } = useLocale();
  const { addItem } = useCart();

  const primaryVariant = product.variants[0];
  const hasVariants = product.variants.length > 1;

  const handleQuickAdd = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (primaryVariant) {
      addItem(product, primaryVariant, 1);
    }
  };

  return (
    <div className="group relative bg-white rounded-xl border border-slate-200 overflow-hidden shadow-subtle hover:shadow-card transition-all duration-200 flex flex-col h-full">
      {/* Thumbnail Container */}
      <Link href={`/products/${product.slug}`} className="block relative aspect-square bg-slate-50 overflow-hidden">
        <img
          src={product.images[0]}
          alt={product.nameEn}
          className="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-300"
          loading="lazy"
        />

        {/* Discount Badge */}
        {product.discountPercent && product.discountPercent > 0 && (
          <span className="absolute top-2.5 left-2.5 bg-red-500 text-white text-[11px] font-extrabold px-2 py-0.5 rounded-full shadow-sm">
            -{product.discountPercent}%
          </span>
        )}

        {/* Variant count pill */}
        {hasVariants && (
          <span className="absolute bottom-2.5 left-2.5 bg-slate-900/80 backdrop-blur-sm text-white text-[10px] font-medium px-2 py-0.5 rounded-md">
            {product.variants.length} {language === "bn" ? "ভ্যারিয়েন্ট" : "Variants"}
          </span>
        )}
      </Link>

      {/* Content */}
      <div className="p-3.5 flex flex-col flex-1">
        <div className="flex items-center justify-between text-xs text-slate-500 mb-1">
          <span className="font-semibold text-emerald-700 uppercase text-[10px] tracking-wider">
            {product.brand}
          </span>
          <div className="flex items-center gap-1 text-amber-500 font-bold text-[11px]">
            <Star className="w-3.5 h-3.5 fill-current" />
            <span>{product.rating}</span>
            <span className="text-slate-400 font-normal">({product.reviewCount})</span>
          </div>
        </div>

        <Link
          href={`/products/${product.slug}`}
          className="text-sm font-semibold text-slate-900 group-hover:text-emerald-600 transition line-clamp-2 leading-snug mb-2"
        >
          {language === "bn" ? product.nameBn : product.nameEn}
        </Link>

        {/* Price & Action */}
        <div className="mt-auto pt-2 flex items-center justify-between border-t border-slate-100">
          <div>
            <p className="text-base font-bold text-slate-900 font-mono">
              {formatPrice(product.sellingPrice, language)}
            </p>
            {product.regularPrice > product.sellingPrice && (
              <p className="text-xs text-slate-400 line-through font-mono">
                {formatPrice(product.regularPrice, language)}
              </p>
            )}
          </div>

          <button
            onClick={handleQuickAdd}
            className="w-9 h-9 rounded-lg bg-emerald-50 hover:bg-emerald-600 text-emerald-700 hover:text-white flex items-center justify-center transition shadow-sm active:scale-95"
            title={language === "bn" ? "কার্টে যোগ করুন" : "Add to Cart"}
            aria-label="Add to Cart"
          >
            <ShoppingCart className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
