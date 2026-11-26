"use client";

import React from "react";
import Link from "next/link";
import Image from "next/image";
import { Star, ShoppingCart, Heart, Plus, Minus, Zap, ShieldCheck } from "lucide-react";
import { cardImage, cardToProduct, hasPriceRange, localized, savingsOf, type ApiProductCard } from "@/lib/api/catalog";
import { formatMoney, takaToPoisha } from "@/lib/api/money";
import { useLocale } from "@/context/LocaleContext";
import { useCart } from "@/context/CartContext";
import { useWishlist } from "@/context/WishlistContext";

interface ProductCardProps {
  product: ApiProductCard;
}

/** "0% EMI" badge threshold, compared against the API price (integer poisha). */
const EMI_MIN_PRICE = takaToPoisha(10000);

export function ProductCard({ product }: ProductCardProps) {
  const { language } = useLocale();
  const { items, addItem, updateQuantity, removeItem } = useCart();
  const { isWishlisted, toggleWishlist } = useWishlist();
  const productId = String(product.id);
  const wishlisted = isWishlisted(productId);

  // Cart boundary (until FE-05): the mock cart takes a mock-shaped Product + its priced variant.
  const cartProduct = cardToProduct(product);
  const primaryVariant = cartProduct.variants[0];
  const cartItem = items.find((i) => i.variantId === primaryVariant.id);

  const savings = savingsOf(product.regular_price, product.selling_price);
  const isEmiEligible = product.selling_price.amount >= EMI_MIN_PRICE;
  const inStock = product.in_stock;
  const name = localized(product, language);

  const handleQuickAdd = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (primaryVariant) {
      addItem(cartProduct, primaryVariant, 1);
    }
  };

  const handleIncrement = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (primaryVariant && cartItem) {
      updateQuantity(primaryVariant.id, cartItem.quantity + 1);
    }
  };

  const handleDecrement = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (primaryVariant && cartItem) {
      if (cartItem.quantity <= 1) {
        removeItem(primaryVariant.id);
      } else {
        updateQuantity(primaryVariant.id, cartItem.quantity - 1);
      }
    }
  };

  const handleWishlist = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    toggleWishlist(productId);
  };

  return (
    <div className="group relative bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800/80 overflow-hidden shadow-subtle hover:shadow-card hover:border-emerald-300/80 dark:hover:border-emerald-700/60 transition-all duration-300 flex flex-col h-full">
      {/* Thumbnail Container */}
      <Link href={`/products/${product.slug}`} className="block relative aspect-square bg-slate-100 dark:bg-slate-800/50 overflow-hidden">
        <Image
          src={cardImage(product)}
          alt={product.name_en}
          fill
          sizes="(max-width: 768px) 50vw, (max-width: 1200px) 25vw, 20vw"
          className="object-cover object-center group-hover:scale-105 transition-transform duration-300"
        />

        {/* Top-Left Discount / Savings Badge */}
        {product.discount_percent > 0 && (
          <div className="absolute top-2.5 left-2.5 flex flex-col gap-1">
            <span className="bg-rose-600 text-white text-[10px] font-extrabold px-2 py-0.5 rounded-md shadow-sm w-fit">
              -{product.discount_percent}% OFF
            </span>
          </div>
        )}

        {/* Top-Right Wishlist Heart */}
        <button
          type="button"
          onClick={handleWishlist}
          aria-label="Toggle wishlist"
          className={`absolute top-2.5 right-2.5 w-8 h-8 rounded-full flex items-center justify-center backdrop-blur-md border transition shadow-sm ${
            wishlisted
              ? "bg-rose-500 text-white border-rose-500"
              : "bg-white/85 dark:bg-slate-900/85 text-slate-500 dark:text-slate-300 border-slate-200/70 dark:border-slate-700 hover:text-rose-500"
          }`}
        >
          <Heart className={`w-4 h-4 ${wishlisted ? "fill-current" : ""}`} />
        </button>

        {/* Bottom-Left Pickaboo-style FastPick & EMI Pills */}
        <div className="absolute bottom-2.5 left-2.5 right-2.5 flex items-center justify-between gap-1 pointer-events-none">
          <div className="flex items-center gap-1 flex-wrap">
            {inStock && (
              <span className="inline-flex items-center gap-0.5 bg-emerald-600/95 backdrop-blur-sm text-white text-[10px] font-bold px-2 py-0.5 rounded-md shadow-sm">
                <Zap className="w-2.5 h-2.5 fill-current" />
                {language === "bn" ? "এক্সপ্রেস" : "FastPick"}
              </span>
            )}
            {isEmiEligible && (
              <span className="bg-blue-600/95 backdrop-blur-sm text-white text-[10px] font-bold px-2 py-0.5 rounded-md shadow-sm">
                0% EMI
              </span>
            )}
          </div>
        </div>
      </Link>

      {/* Content */}
      <div className="p-3.5 flex flex-col flex-1">
        <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 mb-1">
          <span className="inline-flex items-center gap-1 font-bold text-emerald-600 dark:text-emerald-400 uppercase text-[10px] tracking-wider">
            <ShieldCheck className="w-3 h-3" />
            {product.brand ? localized(product.brand, language) : ""}
          </span>
          <div className="flex items-center gap-1 text-amber-500 font-bold text-[11px]">
            <Star className="w-3.5 h-3.5 fill-current" />
            <span>{product.rating.average}</span>
            <span className="text-slate-400 font-normal">({product.rating.count})</span>
          </div>
        </div>

        <Link
          href={`/products/${product.slug}`}
          className="text-sm font-bold text-slate-900 dark:text-white group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition line-clamp-2 leading-snug mb-2"
        >
          {name}
        </Link>

        {/* Price Block */}
        <div className="mt-auto pt-2 space-y-2.5">
          <div className="flex items-baseline justify-between gap-2">
            <div>
              <div className="flex items-baseline gap-1.5">
                <p className="text-base font-black text-slate-900 dark:text-white font-mono">
                  {hasPriceRange(product) && (
                    <span className="text-[10px] font-semibold text-slate-400 mr-1 font-sans">{language === "bn" ? "শুরু" : "from"}</span>
                  )}
                  {formatMoney(product.selling_price, language)}
                </p>
                {savings && (
                  <p className="text-xs text-slate-400 line-through font-mono">
                    {formatMoney(product.regular_price, language)}
                  </p>
                )}
              </div>
              {savings && (
                <p className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400">
                  {language === "bn" ? `সাশ্রয় ${formatMoney(savings, language)}` : `Save ${formatMoney(savings, language)}`}
                </p>
              )}
            </div>
          </div>

          {/* Arogga-style Inline Action Button / Quantity Stepper */}
          {cartItem ? (
            <div className="flex items-center justify-between bg-emerald-600 dark:bg-emerald-500 text-white dark:text-slate-950 rounded-xl p-1 shadow-sm">
              <button
                type="button"
                onClick={handleDecrement}
                aria-label="Decrease quantity"
                className="w-8 h-7 rounded-lg hover:bg-emerald-700 dark:hover:bg-emerald-400 flex items-center justify-center transition active:scale-90"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <span className="text-xs font-extrabold font-mono">
                {cartItem.quantity} {language === "bn" ? "টি কার্টে" : "in Cart"}
              </span>
              <button
                type="button"
                onClick={handleIncrement}
                aria-label="Increase quantity"
                className="w-8 h-7 rounded-lg hover:bg-emerald-700 dark:hover:bg-emerald-400 flex items-center justify-center transition active:scale-90"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={handleQuickAdd}
              disabled={!inStock}
              className="w-full py-2 px-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-600 dark:hover:bg-emerald-500 text-emerald-700 dark:text-emerald-300 hover:text-white dark:hover:text-slate-950 border border-emerald-200/80 dark:border-emerald-800/60 hover:border-transparent font-bold text-xs flex items-center justify-center gap-1.5 transition-all duration-200 active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <ShoppingCart className="w-3.5 h-3.5" />
              <span>
                {!inStock
                  ? language === "bn"
                    ? "স্টক শেষ"
                    : "Out of Stock"
                  : language === "bn"
                  ? "কার্টে যোগ করুন"
                  : "Add to Cart"}
              </span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
