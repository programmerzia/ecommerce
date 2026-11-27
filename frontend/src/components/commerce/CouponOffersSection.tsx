"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Ticket, Copy, Check, ArrowRight, Sparkles, Tag } from "lucide-react";
import { useLocale } from "@/context/LocaleContext";
import { useCart } from "@/context/CartContext";
import { useToast } from "@/components/common/ToastProvider";
import { bpsToPercentText, couponErrorText, couponsApi, formatMoney, type PublicCoupon } from "@/lib/api";

const COUPON_THEMES = [
  {
    bg: "from-emerald-600 to-teal-700",
    lightBg: "bg-emerald-50 dark:bg-emerald-950/40",
    border: "border-emerald-200 dark:border-emerald-800/60",
    text: "text-emerald-700 dark:text-emerald-300",
  },
  {
    bg: "from-rose-600 to-pink-700",
    lightBg: "bg-rose-50 dark:bg-rose-950/40",
    border: "border-rose-200 dark:border-rose-800/60",
    text: "text-rose-700 dark:text-rose-300",
  },
  {
    bg: "from-indigo-600 to-blue-700",
    lightBg: "bg-indigo-50 dark:bg-indigo-950/40",
    border: "border-indigo-200 dark:border-indigo-800/60",
    text: "text-indigo-700 dark:text-indigo-300",
  },
];

interface CouponOffersSectionProps {
  showHeaderLink?: boolean;
}

export function CouponOffersSection({ showHeaderLink = true }: CouponOffersSectionProps) {
  const { language } = useLocale();
  const { applyCoupon, coupon: appliedCoupon } = useCart();
  const toast = useToast();
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  // null while loading; a failed read shows no section (offers are optional, the page works without them)
  const [coupons, setCoupons] = useState<PublicCoupon[] | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    couponsApi
      .publicList(controller.signal)
      .then(setCoupons)
      .catch(() => {
        if (!controller.signal.aborted) setCoupons([]);
      });
    return () => controller.abort();
  }, []);

  const bn = language === "bn";

  const handleCopyAndApply = async (code: string) => {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(code).catch(() => {});
    }
    setCopiedCode(code);
    setTimeout(() => setCopiedCode(null), 2200);
    // Nothing to apply to an empty cart; the API says so, and says "not available yet" until Promotions ships
    const res = await applyCoupon(code);
    if (!res.success) toast.error({ code: res.error.code, status: 422, message: couponErrorText(res.error, language) });
  };

  if (coupons !== null && coupons.length === 0) return null;

  if (coupons === null) {
    return (
      <section id="special-offers" className="my-8" aria-busy="true">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-28 rounded-2xl bg-slate-100 dark:bg-slate-800 animate-pulse" />
          ))}
        </div>
      </section>
    );
  }

  return (
    <section id="special-offers" className="my-8">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2.5">
          <div className="p-2 bg-rose-100 dark:bg-rose-950/60 rounded-xl text-rose-600 dark:text-rose-400">
            <Ticket className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-lg sm:text-xl font-black text-slate-900 dark:text-white tracking-tight">
                {language === "bn" ? "স্পেশাল অফার ও ডিসকাউন্ট কুপন" : "Coupons & Special Offers"}
              </h2>
              <span className="hidden sm:inline-flex items-center gap-1 bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20 text-[10px] font-extrabold px-2 py-0.5 rounded-full">
                <Sparkles className="w-3 h-3" />
                {language === "bn" ? "ক্লিক করে সংগ্রহ করুন" : "1-Click Collect"}
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {language === "bn"
                ? "কার্টে বা চেকআউটে কোড ব্যবহার করে অতিরিক্ত ছাড় উপভোগ করুন"
                : "Collect promo vouchers and enjoy instant extra savings at checkout"}
            </p>
          </div>
        </div>

        {showHeaderLink && (
          <Link
            href="/offers"
            className="text-xs sm:text-sm font-bold text-emerald-600 dark:text-emerald-400 hover:text-emerald-700 dark:hover:text-emerald-300 flex items-center gap-1 transition shrink-0"
          >
            <span>{language === "bn" ? "সকল অফার" : "All Offers"}</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        )}
      </div>

      {/* Voucher Ticket Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {coupons.map((coupon, idx) => {
          const theme = COUPON_THEMES[idx % COUPON_THEMES.length];
          const isCopied = copiedCode === coupon.code;
          const isApplied = appliedCoupon?.code === coupon.code;

          const headline =
            coupon.type === "fixed" && coupon.value
              ? `${formatMoney(coupon.value, language)} ${bn ? "ছাড়" : "OFF"}`
              : coupon.type === "percentage" && coupon.value_bps !== null
              ? `${bpsToPercentText(coupon.value_bps)}% ${bn ? "ছাড়" : "OFF"}`
              : bn
              ? "ফ্রি ডেলিভারি"
              : "FREE DELIVERY";
          const description = (bn ? coupon.description_bn || coupon.name_bn : coupon.description_en || coupon.name_en) || coupon.code;
          const expiry = coupon.ends_at
            ? new Intl.DateTimeFormat(bn ? "bn-BD" : "en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Dhaka" }).format(new Date(coupon.ends_at))
            : null;

          return (
            <div
              key={coupon.code}
              className={`relative flex items-stretch rounded-2xl border ${theme.border} bg-white dark:bg-slate-900 shadow-subtle hover:shadow-card overflow-hidden transition-all`}
            >
              {/* Left Discount Ticket Stub */}
              <div
                className={`w-28 sm:w-32 bg-gradient-to-br ${theme.bg} text-white p-3.5 flex flex-col items-center justify-center text-center shrink-0 relative`}
              >
                <Tag className="w-4 h-4 opacity-80 mb-1" />
                <span className="font-black text-sm sm:text-base leading-tight tracking-tight">
                  {headline}
                </span>
                {coupon.max_discount_amount && (
                  <span className="text-[10px] text-white/85 font-medium mt-0.5">
                    {bn ? `সর্বোচ্চ ${formatMoney(coupon.max_discount_amount, language)}` : `Up to ${formatMoney(coupon.max_discount_amount, language)}`}
                  </span>
                )}
                {/* Perforated Ticket Cutouts */}
                <span className="absolute -right-2 top-1/2 -translate-y-1/2 w-4 h-4 rounded-full bg-slate-50 dark:bg-slate-950" />
              </div>

              {/* Right Voucher Details & Action */}
              <div className="flex-1 p-3.5 pl-4 flex flex-col justify-between gap-2 min-w-0">
                <div>
                  <p className="text-xs font-bold text-slate-900 dark:text-white line-clamp-2 leading-snug">
                    {description}
                  </p>
                  <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-1 font-medium">
                    {coupon.min_order_amount.amount > 0 && (
                      <>
                        {bn ? "ন্যূনতম অর্ডার:" : "Min. spend:"}{" "}
                        <strong className="text-slate-700 dark:text-slate-300 font-mono">{formatMoney(coupon.min_order_amount, language)}</strong>
                        {" · "}
                      </>
                    )}
                    {expiry ? `${bn ? "মেয়াদ:" : "Exp:"} ${expiry}` : bn ? "মেয়াদ সীমাহীন" : "No expiry"}
                    {coupon.first_order_only && ` · ${bn ? "প্রথম অর্ডারে" : "First order only"}`}
                    {coupon.restricted && ` · ${bn ? "নির্বাচিত পণ্যে" : "Selected items only"}`}
                  </p>
                </div>

                <div className="flex items-center justify-between gap-2 pt-1">
                  <span
                    className={`font-mono font-black text-xs px-2.5 py-1 rounded-lg border border-dashed ${theme.border} ${theme.lightBg} ${theme.text}`}
                  >
                    {coupon.code}
                  </span>

                  <button
                    type="button"
                    onClick={() => handleCopyAndApply(coupon.code)}
                    className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-[11px] font-bold transition active:scale-95 ${
                      isCopied || isApplied
                        ? "bg-emerald-600 text-white"
                        : "bg-slate-900 dark:bg-slate-800 hover:bg-emerald-600 dark:hover:bg-emerald-600 text-white"
                    }`}
                  >
                    {isCopied ? (
                      <>
                        <Check className="w-3 h-3" />
                        <span>{language === "bn" ? "কপি হয়েছে" : "Copied!"}</span>
                      </>
                    ) : isApplied ? (
                      <>
                        <Check className="w-3 h-3" />
                        <span>{language === "bn" ? "প্রয়োগকৃত" : "Collected"}</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3" />
                        <span>{language === "bn" ? "কোড নিন" : "Collect"}</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
