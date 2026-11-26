"use client";

import React, { useState } from "react";
import Link from "next/link";
import { X, Plus, Minus, Trash2, ShoppingBag, ArrowRight, Tag, Check, AlertCircle } from "lucide-react";
import { useCart } from "@/context/CartContext";
import { useLocale } from "@/context/LocaleContext";
import { RemovedItemsNotice, LineNotices } from "@/components/commerce/CartNotices";
import { cartItemImage, formatMoney, isBuyable, itemName, itemVariantLabel } from "@/lib/api";

export function CartDrawer() {
  const {
    items,
    isDrawerOpen,
    closeDrawer,
    updateQuantity,
    removeItem,
    coupon,
    applyCoupon,
    removeCoupon,
    subtotal,
    discountTotal,
    total,
    itemCount,
    isBusy,
  } = useCart();
  const { language, t } = useLocale();

  const [couponCode, setCouponCode] = useState("");
  const [couponStatus, setCouponStatus] = useState<{ type: "success" | "error" | null; message: string }>({
    type: null,
    message: "",
  });

  if (!isDrawerOpen) return null;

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
    <div className="fixed inset-0 z-50 overflow-hidden animate-in fade-in duration-200">
      {/* Backdrop */}
      <div
        onClick={closeDrawer}
        className="absolute inset-0 bg-slate-950/60 backdrop-blur-sm transition-opacity"
      />

      <div className="fixed inset-y-0 right-0 max-w-full flex pl-10">
        <div className="w-screen max-w-md bg-white dark:bg-slate-900 shadow-2xl flex flex-col border-l border-slate-200 dark:border-slate-800 transition-colors">
          {/* Header */}
          <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50 dark:bg-slate-950">
            <div className="flex items-center gap-2.5">
              <div className="p-2 bg-emerald-100 dark:bg-emerald-950/80 rounded-lg text-emerald-700 dark:text-emerald-300">
                <ShoppingBag className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-bold text-slate-900 dark:text-white text-base">
                  {language === "bn" ? "আপনার শপিং কার্ট" : "Your Shopping Cart"}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {itemCount} {language === "bn" ? "টি পণ্য যুক্ত আছে" : "items in cart"}
                </p>
              </div>
            </div>

            <button
              onClick={closeDrawer}
              className="p-1.5 rounded-lg text-slate-400 dark:text-slate-500 hover:text-slate-700 dark:hover:text-white hover:bg-slate-200 dark:hover:bg-slate-800 transition"
              aria-label="Close cart"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Cart Items List */}
          <div className="flex-1 overflow-y-auto p-4 sm:p-5 divide-y divide-slate-100 dark:divide-slate-800">
            <div className="pb-3 empty:hidden">
              <RemovedItemsNotice />
            </div>
            {items.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center p-6 space-y-4">
                <div className="w-16 h-16 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-400 dark:text-slate-500">
                  <ShoppingBag className="w-8 h-8" />
                </div>
                <div>
                  <h4 className="text-base font-bold text-slate-900 dark:text-white">
                    {language === "bn" ? "কার্টটি বর্তমানে খালি" : "Your Cart is Empty"}
                  </h4>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-xs">
                    {language === "bn"
                      ? "পণ্য ব্রাউজ করে আপনার পছন্দের পণ্য কার্টে যোগ করুন।"
                      : "Explore our featured categories and add items to your cart."}
                  </p>
                </div>
                <button
                  onClick={closeDrawer}
                  className="bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs px-5 py-2.5 rounded-full transition shadow-sm"
                >
                  {language === "bn" ? "কেনাকাটা শুরু করুন" : "Start Shopping"}
                </button>
              </div>
            ) : (
              items.map((item) => {
                const buyable = isBuyable(item);
                return (
                <div key={item.id} className={`py-4 flex gap-3.5 items-start ${buyable ? "" : "opacity-60"}`}>
                  <img
                    src={cartItemImage(item)}
                    alt={item.name_en}
                    className="w-16 h-16 object-cover rounded-xl border border-slate-200 dark:border-slate-700 shrink-0 bg-slate-50 dark:bg-slate-800"
                  />
                  <div className="flex-1 min-w-0">
                    <h4 className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                      {itemName(item, language)}
                    </h4>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 font-medium">
                      {itemVariantLabel(item, language) || "Standard"}
                    </p>
                    <p className="text-sm font-bold text-emerald-600 dark:text-emerald-400 font-mono mt-1">
                      {formatMoney(item.unit_price, language)}
                    </p>
                    <LineNotices item={item} />

                    {/* Quantity controls */}
                    <div className="flex items-center justify-between mt-2.5">
                      <div className="flex items-center border border-slate-200 dark:border-slate-700 rounded-lg bg-slate-50 dark:bg-slate-800 overflow-hidden">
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
                </div>
                );
              })
            )}
          </div>

          {/* Footer Checkout Summary */}
          {items.length > 0 && (
            <div className="p-4 sm:p-5 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 space-y-3.5">
              {/* Coupon Form */}
              <div className="space-y-1.5">
                {coupon ? (
                  <div className="flex items-center justify-between bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800/80 text-emerald-800 dark:text-emerald-300 text-xs px-3 py-2 rounded-lg font-medium">
                    <div className="flex items-center gap-1.5">
                      <Tag className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                      <span>{coupon.code}{coupon.valid ? ` applied (-${formatMoney(coupon.discount, language)})` : ""}</span>
                    </div>
                    <button
                      onClick={() => void removeCoupon()}
                      className="text-emerald-700 dark:text-emerald-400 hover:text-red-600 dark:hover:text-red-400 text-[11px] font-bold"
                    >
                      {language === "bn" ? "মুছুন" : "Remove"}
                    </button>
                  </div>
                ) : (
                  <form onSubmit={handleApplyCoupon} className="flex gap-2">
                    <input
                      type="text"
                      value={couponCode}
                      onChange={(e) => setCouponCode(e.target.value)}
                      placeholder={language === "bn" ? "কুপন কোড (যেমন: WELCOME200)" : "Coupon (e.g. WELCOME200)"}
                      className="flex-1 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white text-xs px-3 py-2 rounded-lg uppercase outline-none focus:border-emerald-600 dark:focus:border-emerald-400"
                    />
                    <button
                      type="submit"
                      className="bg-slate-900 hover:bg-slate-800 dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white text-xs font-bold px-3 py-2 rounded-lg transition"
                    >
                      {t("apply")}
                    </button>
                  </form>
                )}
                {coupon && !coupon.valid && coupon.message && (
                  <p className="text-[11px] font-medium flex items-center gap-1 text-red-500">
                    <AlertCircle className="w-3 h-3 shrink-0" />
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
                      <Check className="w-3 h-3 shrink-0" />
                    ) : (
                      <AlertCircle className="w-3 h-3 shrink-0" />
                    )}
                    <span>{couponStatus.message}</span>
                  </p>
                )}
              </div>

              {/* Price Rows */}
              <div className="space-y-1.5 text-xs text-slate-600 dark:text-slate-400 border-t border-slate-200 dark:border-slate-800 pt-3">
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
                <div className="flex justify-between text-sm font-extrabold text-slate-950 dark:text-white border-t border-slate-200 dark:border-slate-800 pt-2">
                  <span>{t("total")}</span>
                  <span className="font-mono text-emerald-600 dark:text-emerald-400 text-base">{formatMoney(total, language)}</span>
                </div>
              </div>

              {/* Checkout Link Button */}
              <Link
                href="/checkout"
                onClick={closeDrawer}
                className="w-full flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold py-3 rounded-xl text-sm transition shadow-md hover:shadow-emerald-600/20 active:scale-95"
              >
                <span>{t("proceedToCheckout")}</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
