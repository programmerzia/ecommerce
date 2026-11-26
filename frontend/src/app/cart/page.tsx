"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  ShoppingBag,
  Trash2,
  Plus,
  Minus,
  ArrowRight,
  Tag,
  ShieldCheck,
  Check,
  AlertCircle,
  ChevronRight,
} from "lucide-react";
import { Navbar } from "@/components/layout/Navbar";
import { CategoryNav } from "@/components/layout/CategoryNav";
import { Footer } from "@/components/layout/Footer";
import { WhatsAppButton } from "@/components/layout/WhatsAppButton";
import { useCart } from "@/context/CartContext";
import { useLocale } from "@/context/LocaleContext";
import { RemovedItemsNotice, LineNotices } from "@/components/commerce/CartNotices";
import { cartItemImage, formatMoney, isBuyable, itemName, itemVariantLabel, type ApiCartItem } from "@/lib/api";

export default function CartPage() {
  const {
    items,
    updateQuantity,
    removeItem,
    clearCart,
    coupon,
    applyCoupon,
    removeCoupon,
    subtotal,
    discountTotal,
    total,
    itemCount,
    isBusy,
    isLoading,
  } = useCart();
  const { language, t } = useLocale();

  const [couponCode, setCouponCode] = useState("");
  const [couponStatus, setCouponStatus] = useState<{ type: "success" | "error" | null; message: string }>({
    type: null,
    message: "",
  });

  const handleApplyCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!couponCode.trim()) return;
    const res = await applyCoupon(couponCode);
    if (res.success) {
      setCouponStatus({ type: "success", message: res.message });
      setCouponCode("");
    } else {
      setCouponStatus({ type: "error", message: res.message });
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors">
      <Navbar />
      <CategoryNav />

      <main className="store-container py-8 flex-1">
        {/* Breadcrumb */}
        <nav className="flex items-center space-x-2 text-xs text-slate-500 dark:text-slate-400 mb-6">
          <Link href="/" className="hover:text-emerald-600 dark:hover:text-emerald-400 transition">
            Home
          </Link>
          <ChevronRight className="w-3.5 h-3.5" />
          <span className="text-slate-900 dark:text-white font-semibold">{t("cart")}</span>
        </nav>

        <div className="flex items-center justify-between pb-4 border-b border-slate-200 dark:border-slate-800 mb-6">
          <div className="flex items-center gap-3">
            <h1 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight">
              {language === "bn" ? "আপনার শপিং ব্যাগ" : "Shopping Cart"}
            </h1>
            <span className="bg-emerald-100 dark:bg-emerald-950/80 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 text-xs font-bold px-2.5 py-0.5 rounded-full font-mono">
              {itemCount} {language === "bn" ? "টি আইটেম" : "items"}
            </span>
          </div>

          {items.length > 0 && (
            <button
              onClick={() => void clearCart()}
              disabled={isBusy}
              className="text-xs text-slate-500 dark:text-slate-400 hover:text-red-600 dark:hover:text-red-400 font-medium transition"
            >
              {language === "bn" ? "কার্ট খালি করুন" : "Clear Cart"}
            </button>
          )}
        </div>

        <div className="mb-4 empty:hidden">
          <RemovedItemsNotice />
        </div>

        {isLoading && items.length === 0 ? (
          <div className="space-y-3" aria-busy="true">
            {[0, 1].map((i) => (
              <div key={i} className="h-28 rounded-2xl bg-slate-200 dark:bg-slate-800 animate-pulse" />
            ))}
          </div>
        ) : items.length === 0 ? (
          <div className="bg-white dark:bg-slate-900 rounded-2xl p-12 text-center border border-slate-200 dark:border-slate-800 shadow-subtle space-y-4 max-w-lg mx-auto my-8 transition-colors">
            <div className="w-20 h-20 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-400 dark:text-slate-500 mx-auto">
              <ShoppingBag className="w-10 h-10" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                {language === "bn" ? "আপনার কার্টটি খালি" : "Your Shopping Cart is Empty"}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-sm mx-auto">
                {language === "bn"
                  ? "আমাদের সেরা গ্যাজেট, লাইফস্টাইল ও ঐতিহ্যবাহী কালেকশন দেখতে শপে ফিরে যান।"
                  : "Explore our featured categories and authentic collections to find what you love."}
              </p>
            </div>
            <Link
              href="/products"
              className="inline-flex items-center gap-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs px-6 py-3 rounded-full transition shadow-sm"
            >
              <span>{language === "bn" ? "পণ্য ব্রাউজ করুন" : "Explore Catalog"}</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            {/* Items Table */}
            <div className="lg:col-span-8 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-subtle overflow-hidden transition-colors">
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {items.map((item: ApiCartItem) => {
                  const buyable = isBuyable(item);
                  return (
                  <div key={item.id} className={`p-4 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${buyable ? "" : "opacity-60"}`}>
                    <div className="flex items-center gap-4">
                      <img
                        src={cartItemImage(item)}
                        alt={item.name_en}
                        className="w-20 h-20 object-cover rounded-xl border border-slate-200 dark:border-slate-700 shrink-0 bg-slate-50 dark:bg-slate-800"
                      />
                      <div className="space-y-1">
                        <Link
                          href={`/products/${item.product_slug}`}
                          className="font-bold text-slate-900 dark:text-white hover:text-emerald-600 dark:hover:text-emerald-400 transition text-sm sm:text-base line-clamp-1"
                        >
                          {itemName(item, language)}
                        </Link>
                        <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                          Variant: <strong className="text-slate-700 dark:text-slate-300">{itemVariantLabel(item, language) || "Standard"}</strong>
                        </p>
                        <p className="text-xs text-slate-400 dark:text-slate-500 font-mono">
                          SKU: {item.sku}
                        </p>
                        <p className="text-sm font-bold text-emerald-600 dark:text-emerald-400 font-mono sm:hidden">
                          {formatMoney(item.unit_price, language)}
                        </p>
                        <LineNotices item={item} />
                      </div>
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-6 sm:gap-8 pt-2 sm:pt-0 border-t sm:border-0 border-slate-100 dark:border-slate-800">
                      <span className="hidden sm:inline font-bold text-slate-800 dark:text-slate-200 font-mono text-sm">
                        {formatMoney(item.unit_price, language)}
                      </span>

                      {/* Quantity Stepper */}
                      <div className="flex items-center border border-slate-300 dark:border-slate-700 rounded-lg bg-slate-50 dark:bg-slate-800 overflow-hidden">
                        <button
                          onClick={() => void updateQuantity(item.id, item.quantity - 1)}
                          disabled={isBusy || !buyable || item.quantity <= 1}
                          className="p-1.5 hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-40 transition"
                          aria-label="Decrease quantity"
                        >
                          <Minus className="w-3.5 h-3.5 text-slate-600 dark:text-slate-300" />
                        </button>
                        <span className="w-8 text-center text-xs font-bold text-slate-900 dark:text-white font-mono">
                          {item.quantity}
                        </span>
                        <button
                          onClick={() => void updateQuantity(item.id, item.quantity + 1)}
                          disabled={isBusy || !buyable || item.quantity >= item.max_quantity}
                          className="p-1.5 hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-40 transition"
                          aria-label="Increase quantity"
                        >
                          <Plus className="w-3.5 h-3.5 text-slate-600 dark:text-slate-300" />
                        </button>
                      </div>

                      {/* Line Item Total */}
                      <span className="font-extrabold text-slate-900 dark:text-white font-mono text-sm sm:w-24 text-right">
                        {formatMoney(item.line_total, language)}
                      </span>

                      {/* Remove */}
                      <button
                        onClick={() => void removeItem(item.id)}
                        disabled={isBusy}
                        className="text-slate-400 hover:text-red-500 dark:hover:text-red-400 p-1 transition"
                        title="Remove item"
                        aria-label="Remove item"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                  );
                })}
              </div>
            </div>

            {/* Order Summary Sidebar */}
            <div className="lg:col-span-4 space-y-6">
              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-subtle p-6 space-y-5 transition-colors">
                <h3 className="font-extrabold text-slate-900 dark:text-white text-base pb-3 border-b border-slate-200 dark:border-slate-800">
                  {language === "bn" ? "অর্ডারের সারসংক্ষেপ" : "Order Summary"}
                </h3>

                {/* Coupon Box */}
                <div className="space-y-2">
                  {coupon ? (
                    <div className="flex items-center justify-between bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800/80 text-emerald-800 dark:text-emerald-300 text-xs px-3.5 py-2.5 rounded-xl font-medium">
                      <div className="flex items-center gap-2">
                        <Tag className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                        <span>
                          <strong>{coupon.code}</strong> {coupon.valid ? `(-${formatMoney(coupon.discount, language)})` : ""}
                        </span>
                      </div>
                      <button
                        onClick={() => void removeCoupon()}
                        className="text-emerald-700 dark:text-emerald-400 hover:text-red-600 dark:hover:text-red-400 text-xs font-bold"
                      >
                        {language === "bn" ? "বাতিল" : "Remove"}
                      </button>
                    </div>
                  ) : (
                    <form onSubmit={handleApplyCoupon} className="flex gap-2">
                      <input
                        type="text"
                        value={couponCode}
                        onChange={(e) => setCouponCode(e.target.value)}
                        placeholder="Coupon code (e.g. WELCOME200)"
                        className="flex-1 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white text-xs px-3.5 py-2.5 rounded-xl uppercase outline-none focus:border-emerald-600 dark:focus:border-emerald-400 focus:bg-white dark:focus:bg-slate-900"
                      />
                      <button
                        type="submit"
                        className="bg-slate-900 hover:bg-slate-800 dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white text-xs font-bold px-4 py-2.5 rounded-xl transition"
                      >
                        {t("apply")}
                      </button>
                    </form>
                  )}
                  {coupon && !coupon.valid && coupon.message && (
                    <p className="text-[11px] font-medium flex items-center gap-1 text-red-500">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                      <span>{coupon.message}</span>
                    </p>
                  )}
                  {couponStatus.message && (
                    <p
                      className={`text-[11px] font-medium flex items-center gap-1 ${
                        couponStatus.type === "success" ? "text-emerald-600 dark:text-emerald-400" : "text-red-500"
                      }`}
                    >
                      {couponStatus.type === "success" ? (
                        <Check className="w-3.5 h-3.5 shrink-0" />
                      ) : (
                        <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                      )}
                      <span>{couponStatus.message}</span>
                    </p>
                  )}
                </div>

                {/* Price Breakdown */}
                <div className="space-y-2.5 text-xs text-slate-600 dark:text-slate-400 border-t border-slate-200 dark:border-slate-800 pt-4">
                  <div className="flex justify-between">
                    <span>{t("subtotal")}</span>
                    <span className="font-bold text-slate-900 dark:text-white font-mono">{formatMoney(subtotal, language)}</span>
                  </div>
                  {discountTotal.amount > 0 && (
                    <div className="flex justify-between text-emerald-600 dark:text-emerald-400 font-medium">
                      <span>{t("discount")}</span>
                      <span className="font-bold font-mono">-{formatMoney(discountTotal, language)}</span>
                    </div>
                  )}
                  <div className="flex justify-between">
                    <span>{t("deliveryCharge")}</span>
                    <span className="font-bold text-slate-900 dark:text-white font-mono">
                      {language === "bn" ? "চেকআউটে" : "At checkout"}
                    </span>
                  </div>
                  <p className="text-[10px] text-slate-400 dark:text-slate-500">
                    * Final delivery fee calculated after district selection at checkout.
                  </p>
                  <div className="flex justify-between text-base font-black text-slate-950 dark:text-white border-t border-slate-200 dark:border-slate-800 pt-3">
                    <span>{t("total")}</span>
                    <span className="font-mono text-emerald-600 dark:text-emerald-400 text-lg">
                      {formatMoney(total, language)}
                    </span>
                  </div>
                </div>

                {/* Checkout CTA */}
                <Link
                  href="/checkout"
                  className="w-full flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold py-3.5 rounded-xl text-sm transition shadow-md hover:shadow-emerald-600/20 active:scale-95"
                >
                  <span>{t("proceedToCheckout")}</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>

                <div className="pt-2 flex items-center justify-center gap-2 text-slate-500 dark:text-slate-400 text-[11px]">
                  <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  <span>100% Secure Checkout Guarantee</span>
                </div>
              </div>
            </div>
          </div>
        )}
      </main>

      <WhatsAppButton />
      <Footer />
    </div>
  );
}
