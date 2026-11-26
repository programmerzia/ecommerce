"use client";

import React, { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { Heart, ShoppingBag, Trash2, ArrowRight, Check, Star } from "lucide-react";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { useCart } from "@/context/CartContext";
import { useLocale } from "@/context/LocaleContext";
import { useWishlist } from "@/context/WishlistContext";
import { useAuth } from "@/context/AuthContext";
import { ErrorState } from "@/components/common/ErrorState";
import { cardImage, localized, savingsOf, type ApiProductCard } from "@/lib/api/catalog";
import { formatMoney } from "@/lib/api/money";
import { useProducts } from "@/lib/use-catalog";

/** A guest's list holds ids only and there is no "products by id" endpoint, so we read the first page of the catalogue and keep the saved ones. Signed-in customers get the API's own cards. */
const WISHLIST_LOOKUP_QUERY = { brands: [], attrs: {}, perPage: 100 };

export default function WishlistPage() {
  const { addItem } = useCart();
  const { language } = useLocale();
  const { user } = useAuth();
  const { wishlistIds, wishlistCards, isLoading: wishlistLoading, removeFromWishlist } = useWishlist();

  const catalogue = useProducts(user ? null : WISHLIST_LOOKUP_QUERY, "wishlist");
  const wishlistItems: ApiProductCard[] = user ? wishlistCards : (catalogue.data?.items ?? []).filter((p) => wishlistIds.includes(String(p.id)));
  const loading = user ? wishlistLoading : catalogue.loading;
  const [notification, setNotification] = useState<string | null>(null);

  const handleMoveToCart = async (card: ApiProductCard) => {
    if (!(await addItem(card.variant_id, 1))) return;
    await removeFromWishlist(String(card.id));
    setNotification(
      language === "bn"
        ? `"${card.name_bn}" কার্টে যুক্ত করা হয়েছে!`
        : `"${card.name_en}" moved to your shopping cart!`
    );
    setTimeout(() => setNotification(null), 3000);
  };

  const handleRemove = (productId: string) => {
    void removeFromWishlist(productId);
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
        {!user && catalogue.error ? (
          <ErrorState error={catalogue.error} onRetry={catalogue.reload} />
        ) : loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5" aria-busy="true">
            {[0, 1, 2].map((i) => (
              <div key={i} className="aspect-[3/4] rounded-2xl bg-slate-200 dark:bg-slate-800 animate-pulse" />
            ))}
          </div>
        ) : wishlistItems.length === 0 ? (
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
              const savings = savingsOf(product.regular_price, product.selling_price);

              return (
                <div
                  key={product.id}
                  className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-subtle flex flex-col justify-between group"
                >
                  <div className="p-4 space-y-3">
                    {/* Image and Badges */}
                    <div className="relative aspect-square w-full rounded-xl overflow-hidden bg-slate-100 dark:bg-slate-800">
                      <Image
                        src={cardImage(product)}
                        alt={product.name_en}
                        fill
                        className="object-cover group-hover:scale-105 transition duration-300"
                      />
                      <button
                        onClick={() => handleRemove(String(product.id))}
                        className="absolute top-2.5 right-2.5 w-8 h-8 bg-white/90 dark:bg-slate-900/90 backdrop-blur-sm text-slate-400 dark:text-slate-400 hover:text-red-600 dark:hover:text-red-400 rounded-full flex items-center justify-center shadow-sm transition border border-slate-100 dark:border-slate-800"
                        title="Remove from wishlist"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>

                      {product.in_stock ? (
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
                        {product.brand ? localized(product.brand, language) : ""}
                      </span>
                      <h4 className="text-xs font-bold text-slate-900 dark:text-white line-clamp-2 mt-0.5">
                        <Link href={`/products/${product.slug}`} className="hover:text-emerald-600 dark:hover:text-emerald-400 transition">
                          {localized(product, language)}
                        </Link>
                      </h4>

                      <div className="flex items-center gap-1.5 mt-1 text-[11px] text-amber-500">
                        <Star className="w-3.5 h-3.5 fill-current" />
                        <span className="font-bold">{product.rating.average}</span>
                        <span className="text-slate-400 dark:text-slate-500">({product.rating.count})</span>
                      </div>
                    </div>

                    {/* Price */}
                    <div className="flex items-baseline gap-2 pt-1">
                      <span className="font-mono font-black text-sm text-emerald-600 dark:text-emerald-400">
                        {formatMoney(product.selling_price, language)}
                      </span>
                      {savings && (
                        <span className="font-mono text-xs text-slate-400 dark:text-slate-500 line-through">
                          {formatMoney(product.regular_price, language)}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Move to Cart Action Button */}
                  <div className="p-4 pt-0">
                    <button
                      onClick={() => handleMoveToCart(product)}
                      disabled={!product.in_stock}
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
