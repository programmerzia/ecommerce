"use client";

import React, { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { Heart, ShoppingBag, Trash2, ArrowRight, Check, Star } from "lucide-react";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { useCart } from "@/context/CartContext";
import { useLocale } from "@/context/LocaleContext";
import { MOCK_PRODUCTS } from "@/data/mock-products";
import { formatPrice } from "@/lib/formatters";
import { Product } from "@/types";

export default function WishlistPage() {
  const { addItem, openDrawer } = useCart();
  const { language } = useLocale();

  // Initial wishlist populated with mock items (e.g. products 1, 2, 4)
  const [wishlistItems, setWishlistItems] = useState<Product[]>([
    MOCK_PRODUCTS[0],
    MOCK_PRODUCTS[1],
    MOCK_PRODUCTS[3],
  ]);

  const [notification, setNotification] = useState<string | null>(null);

  const handleMoveToCart = (product: Product) => {
    const defaultVariant = product.variants[0];
    addItem(product, defaultVariant, 1);
    // Remove from wishlist
    setWishlistItems((prev) => prev.filter((p) => p.id !== product.id));
    setNotification(
      language === "bn"
        ? `"${product.nameBn}" কার্টে যুক্ত করা হয়েছে!`
        : `"${product.nameEn}" moved to your shopping cart!`
    );
    openDrawer();
    setTimeout(() => setNotification(null), 3000);
  };

  const handleRemove = (productId: string) => {
    setWishlistItems((prev) => prev.filter((p) => p.id !== productId));
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      <Navbar />

      <main className="max-w-6xl mx-auto px-4 sm:px-6 w-full py-8 flex-1 space-y-6">
        {/* Navigation Tabs Bar */}
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
          <div className="flex items-center gap-6">
            <Link
              href="/account"
              className="text-sm font-bold text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white pb-3 -mb-3.5 transition"
            >
              {language === "bn" ? "প্রোফাইল সারাংশ" : "Account Overview"}
            </Link>
            <Link
              href="/account/orders"
              className="text-sm font-bold text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white pb-3 -mb-3.5 transition"
            >
              {language === "bn" ? "অর্ডার হিস্ট্রি" : "Order History"}
            </Link>
            <Link
              href="/account/wishlist"
              className="text-sm font-extrabold text-emerald-600 border-b-2 border-emerald-600 pb-3 -mb-3.5"
            >
              {language === "bn" ? "উইশলিস্ট" : "Saved Wishlist"} ({wishlistItems.length})
            </Link>
          </div>

          <Link
            href="/products"
            className="text-xs text-emerald-600 dark:text-emerald-400 hover:text-emerald-500 dark:hover:text-emerald-300 font-bold hidden sm:inline-flex items-center gap-1"
          >
            <span>Continue Shopping</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {/* Floating Notification */}
        {notification && (
          <div className="bg-emerald-600 text-white px-4 py-2.5 rounded-xl text-xs font-bold shadow-md flex items-center justify-between animate-in fade-in slide-in-from-top-2">
            <div className="flex items-center gap-2">
              <Check className="w-4 h-4" />
              <span>{notification}</span>
            </div>
          </div>
        )}

        {/* Wishlist Items Grid */}
        {wishlistItems.length === 0 ? (
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-12 text-center space-y-4 shadow-subtle">
            <div className="w-16 h-16 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-400 dark:text-slate-500 flex items-center justify-center mx-auto">
              <Heart className="w-8 h-8" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                {language === "bn" ? "আপনার উইশলিস্ট খালি" : "Your Wishlist is Empty"}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto mt-1">
                {language === "bn"
                  ? "পছন্দের পণ্যের হার্ট আইকনে ক্লিক করে সংরক্ষণ করুন পরবর্তীতে সহজে কেনার জন্য।"
                  : "Explore our catalog and save items you want to purchase later."}
              </p>
            </div>
            <Link
              href="/products"
              className="inline-flex items-center gap-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs px-5 py-2.5 rounded-xl transition shadow-sm"
            >
              <span>{language === "bn" ? "পণ্য দেখুন" : "Explore Products"}</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {wishlistItems.map((product) => {
              const defaultVariant = product.variants[0];
              const price = defaultVariant?.sellingPrice || product.sellingPrice;
              const regularPrice = defaultVariant?.regularPrice || product.regularPrice;

              return (
                <div
                  key={product.id}
                  className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-subtle flex flex-col justify-between group"
                >
                  <div className="p-4 space-y-3">
                    {/* Image and Badges */}
                    <div className="relative aspect-square w-full rounded-xl overflow-hidden bg-slate-100 dark:bg-slate-800">
                      <Image
                        src={product.images[0]}
                        alt={product.nameEn}
                        fill
                        className="object-cover group-hover:scale-105 transition duration-300"
                      />
                      <button
                        onClick={() => handleRemove(product.id)}
                        className="absolute top-2.5 right-2.5 w-8 h-8 bg-white/90 dark:bg-slate-900/90 backdrop-blur-sm text-slate-400 dark:text-slate-400 hover:text-red-600 dark:hover:text-red-400 rounded-full flex items-center justify-center shadow-sm transition border border-slate-100 dark:border-slate-800"
                        title="Remove from wishlist"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>

                      {product.inStock ? (
                        <span className="absolute bottom-2.5 left-2.5 bg-emerald-600 text-white text-[10px] font-bold px-2 py-0.5 rounded-md shadow-sm">
                          In Stock
                        </span>
                      ) : (
                        <span className="absolute bottom-2.5 left-2.5 bg-red-600 text-white text-[10px] font-bold px-2 py-0.5 rounded-md shadow-sm">
                          Out of Stock
                        </span>
                      )}
                    </div>

                    {/* Content */}
                    <div>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                        {product.brand}
                      </span>
                      <h4 className="text-xs font-bold text-slate-900 dark:text-white line-clamp-2 mt-0.5">
                        <Link href={`/products/${product.slug}`} className="hover:text-emerald-600 dark:hover:text-emerald-400 transition">
                          {language === "bn" ? product.nameBn : product.nameEn}
                        </Link>
                      </h4>

                      <div className="flex items-center gap-1.5 mt-1 text-[11px] text-amber-500">
                        <Star className="w-3.5 h-3.5 fill-current" />
                        <span className="font-bold">{product.rating}</span>
                        <span className="text-slate-400 dark:text-slate-500">({product.reviewCount})</span>
                      </div>
                    </div>

                    {/* Price */}
                    <div className="flex items-baseline gap-2 pt-1">
                      <span className="font-mono font-black text-sm text-emerald-600 dark:text-emerald-400">
                        {formatPrice(price, language)}
                      </span>
                      {regularPrice > price && (
                        <span className="font-mono text-xs text-slate-400 dark:text-slate-500 line-through">
                          {formatPrice(regularPrice, language)}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Move to Cart Action Button */}
                  <div className="p-4 pt-0">
                    <button
                      onClick={() => handleMoveToCart(product)}
                      disabled={!product.inStock}
                      className="w-full bg-slate-900 dark:bg-emerald-600 hover:bg-slate-800 dark:hover:bg-emerald-500 disabled:bg-slate-200 dark:disabled:bg-slate-800 disabled:text-slate-400 dark:disabled:text-slate-600 text-white font-bold text-xs py-2.5 rounded-xl transition flex items-center justify-center gap-2 active:scale-95 shadow-sm"
                    >
                      <ShoppingBag className="w-4 h-4" />
                      <span>{language === "bn" ? "কার্টে নিন" : "Move to Cart"}</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>

      <Footer />
    </div>
  );
}
