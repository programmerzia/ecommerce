"use client";

import React, { useState } from "react";
import { AlertCircle, Tag } from "lucide-react";
import { useCart } from "@/context/CartContext";
import { useLocale } from "@/context/LocaleContext";
import { couponErrorText, formatMoney, type CouponErrorInput } from "@/lib/api";

/**
 * The coupon box of the cart page and the cart drawer. Everything shown comes from the API: the
 * discount, the free-delivery flag, and (for a coupon that stopped applying) the error code, which
 * is put into words here in the shopper's language.
 */
export function CouponBox({ compact = false }: { compact?: boolean }) {
  const { coupon, applyCoupon, removeCoupon, isBusy } = useCart();
  const { language, t } = useLocale();
  const bn = language === "bn";
  const [code, setCode] = useState("");
  const [rejection, setRejection] = useState<CouponErrorInput | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const value = code.trim();
    if (!value) return;
    const res = await applyCoupon(value);
    if (res.success) {
      setCode("");
      setRejection(null);
    } else {
      setRejection(res.error);
    }
  };

  const remove = async () => {
    setRejection(null);
    await removeCoupon();
  };

  const pad = compact ? "px-3 py-2" : "px-3.5 py-2.5";
  const rounded = compact ? "rounded-lg" : "rounded-xl";

  return (
    <div className="space-y-1.5" data-testid="coupon-box">
      {coupon ? (
        <>
          <div
            className={`flex items-center justify-between gap-2 border text-xs ${pad} ${rounded} font-medium ${
              coupon.valid
                ? "bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800/80 text-emerald-800 dark:text-emerald-300"
                : "bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800/80 text-amber-900 dark:text-amber-200"
            }`}
            data-testid={coupon.valid ? "coupon-applied" : "coupon-invalid"}
          >
            <div className="flex items-center gap-2 min-w-0">
              <Tag className={`w-4 h-4 shrink-0 ${coupon.valid ? "text-emerald-600 dark:text-emerald-400" : "text-amber-600 dark:text-amber-400"}`} />
              <span className="truncate">
                <strong>{coupon.code}</strong>
                {coupon.valid &&
                  (coupon.free_delivery
                    ? ` ${bn ? "ফ্রি ডেলিভারি" : "free delivery"}`
                    : ` (-${formatMoney(coupon.discount, language)})`)}
              </span>
            </div>
            <button
              type="button"
              onClick={() => void remove()}
              disabled={isBusy}
              className="text-xs font-bold hover:text-red-600 dark:hover:text-red-400 shrink-0 disabled:opacity-50"
              data-testid="coupon-remove"
            >
              {bn ? "বাতিল" : "Remove"}
            </button>
          </div>
          {!coupon.valid && (
            <p className="text-[11px] font-medium flex items-start gap-1 text-amber-700 dark:text-amber-300" role="alert" data-testid="coupon-reason">
              <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-px" />
              <span>
                {couponErrorText({ code: coupon.error_code ?? "COUPON_INVALID", message: coupon.message }, language)}{" "}
                {bn ? "এটি এখন ছাড় দিচ্ছে না।" : "It is not giving a discount right now."}
              </span>
            </p>
          )}
        </>
      ) : (
        <form onSubmit={submit} className="flex gap-2">
          <input
            type="text"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder={bn ? "কুপন কোড (যেমন: WELCOME200)" : "Coupon code (e.g. WELCOME200)"}
            aria-label={bn ? "কুপন কোড" : "Coupon code"}
            className={`flex-1 min-w-0 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white text-xs ${pad} ${rounded} uppercase outline-none focus:border-emerald-600 dark:focus:border-emerald-400 focus:bg-white dark:focus:bg-slate-900`}
          />
          <button
            type="submit"
            disabled={isBusy || !code.trim()}
            className={`bg-slate-900 hover:bg-slate-800 dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white text-xs font-bold ${compact ? "px-3 py-2" : "px-4 py-2.5"} ${rounded} transition disabled:opacity-50`}
          >
            {t("apply")}
          </button>
        </form>
      )}
      {!coupon && rejection && (
        <p className="text-[11px] font-medium flex items-start gap-1 text-red-600 dark:text-red-400" role="alert" data-testid="coupon-error">
          <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-px" />
          <span>{couponErrorText(rejection, language)}</span>
        </p>
      )}
    </div>
  );
}
