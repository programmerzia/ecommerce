"use client";

import React, { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { Star, ShoppingCart, Eye, Check } from "lucide-react";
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
  const [justAdded, setJustAdded] = useState(false);

  const primaryVariant = product.variants[0];
  const hasVariants = product.variants.length > 1;

  const handleQuickAdd = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (primaryVariant) {
      addItem(product, primaryVariant, 1);
      setJustAdded(true);
      setTimeout(() => setJustAdded(false), 1500);
    }
  };

  return (
    <div className="group relative bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800/80 overflow-hidden shadow-subtle hover:shadow-card hover:border-slate-300 dark:hover:border-slate-700 transition-all duration-300 flex flex-col h-full">
      {/* Thumbnail Container */}
      <Link href={`/products/${product.slug}`} className="block relative aspect-square bg-slate-100 dark:bg-slate-800/50 overflow-hidden">
        <Image
          src={product.images[0]}
          alt={product.nameEn}
          fill
          sizes="(max-width: 768px) 50vw, (max-width: 1200px) 25vw, 20vw"
          className="object-cover object-center group-hover:scale-105 transition-transform duration-300"
        />

        {/* Discount Badge */}
        {product.discountPercent && product.discountPercent > 0 && (
          <span className="absolute top-2.5 left-2.5 bg-red-600 text-white text-[10px] font-extrabold px-2 py-0.5 rounded-full shadow-sm">
            -{product.discountPercent}%
          </span>
        )}

        {/* Variant count pill */}
        {hasVariants && (
          <span className="absolute bottom-2.5 left-2.5 bg-slate-900/80 dark:bg-slate-950/80 backdrop-blur-sm text-white text-[10px] font-bold px-2 py-0.5 rounded-md">
            {product.variants.length} {language === "bn" ? "ভ্যারিয়েন্ট" : "Variants"}
          </span>
        )}

        {/* Quick View Overlay Affordance */}
        <div className="absolute inset-0 bg-slate-950/20 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center pointer-events-none">
          <span className="bg-white/90 dark:bg-slate-900/90 backdrop-blur-md text-slate-900 dark:text-white text-[11px] font-bold px-3 py-1.5 rounded-full shadow-md transform translate-y-2 group-hover:translate-y-0 transition-transform">
            {language === "bn" ? "বিস্তারিত দেখুন" : "View Details"}
          </span>
        </div>
      </Link>

      {/* Content */}
      <div className="p-3.5 flex flex-col flex-1">
        <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 mb-1">
          <span className="font-bold text-emerald-600 dark:text-emerald-400 uppercase text-[10px] tracking-wider">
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
          className="text-sm font-bold text-slate-900 dark:text-white group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition line-clamp-2 leading-snug mb-2"
        >
          {language === "bn" ? product.nameBn : product.nameEn}
        </Link>

        {/* Price & Action */}
        <div className="mt-auto pt-2.5 flex items-center justify-between border-t border-slate-100 dark:border-slate-800/80">
          <div>
            <p className="text-base font-black text-slate-900 dark:text-white font-mono">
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
            disabled={!product.inStock}
            className={`w-9 h-9 rounded-xl flex items-center justify-center transition-all duration-200 shadow-subtle active:scale-90 ${
              justAdded
                ? "bg-emerald-600 text-white ring-2 ring-emerald-500/30"
                : "bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-600 dark:hover:bg-emerald-500 text-emerald-700 dark:text-emerald-300 hover:text-white dark:hover:text-slate-950"
            }`}
            title={language === "bn" ? "কার্টে যোগ করুন" : "Add to Cart"}
            aria-label="Add to Cart"
          >
            {justAdded ? (
              <Check className="w-4 h-4 animate-in zoom-in-75" />
            ) : (
              <ShoppingCart className="w-4 h-4" />
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
