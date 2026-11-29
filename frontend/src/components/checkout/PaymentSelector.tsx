"use client";

import React from "react";
import { Banknote, CreditCard, ShieldCheck } from "lucide-react";
import { PaymentMethod } from "@/types";
import { reasonText, type Money, type PaymentMethodInfo } from "@/lib/api";
import { useLocale } from "@/context/LocaleContext";

interface PaymentSelectorProps {
  selectedMethod: PaymentMethod;
  onChange: (method: PaymentMethod) => void;
  /** The server's list (GET /payment/methods) with `available` and `reason`; null while it loads. */
  methods: PaymentMethodInfo[] | null;
  /** `quote.cod.min_order`: named in the "below the COD minimum" reason. */
  codMinOrder?: Money | null;
}

export function PaymentSelector({
  selectedMethod,
  onChange,
  methods,
  codMinOrder,
}: PaymentSelectorProps) {
  const { language } = useLocale();

  const METHODS = [
    {
      id: "cod" as PaymentMethod,
      titleEn: "Cash on Delivery (COD)",
      titleBn: "ক্যাশ অন ডেলিভারি (সিওডি)",
      descEn: "Pay cash to courier rider upon receiving and inspecting parcel",
      descBn: "পণ্য হাতে পেয়ে দেখে ডেলিভারি রাইডারের নিকট টাকা পরিশোধ করুন",
      badge: "Most Popular in BD",
      badgeColor: "bg-emerald-100 text-emerald-800",
      icon: <Banknote className="w-5 h-5 text-emerald-600" />,
    },
    {
      id: "bkash" as PaymentMethod,
      titleEn: "bKash Online Payment",
      titleBn: "বিকাশ পেমেন্ট",
      descEn: "Fast & secure payment using official bKash Merchant Gateway",
      descBn: "অফিসিয়াল বিকাশ গেটওয়ে দিয়ে সহজ ও নিরাপদ পেমেন্ট",
      badge: "Instant 5% Cashback",
      badgeColor: "bg-[#E2136E]/10 text-[#E2136E] border border-[#E2136E]/20",
      logo: (
        <span className="bg-[#E2136E] text-white font-extrabold text-xs px-2.5 py-1 rounded-md">
          bKash
        </span>
      ),
    },
    {
      id: "nagad" as PaymentMethod,
      titleEn: "Nagad MFS Payment",
      titleBn: "নগদ পেমেন্ট",
      descEn: "Direct checkout via Nagad digital payment service",
      descBn: "নগদ ডিজিটাল পেমেন্ট সার্ভিসের মাধ্যমে সরাসরি পেমেন্ট",
      logo: (
        <span className="bg-[#F7931E] text-white font-extrabold text-xs px-2.5 py-1 rounded-md">
          Nagad
        </span>
      ),
    },
    {
      id: "card" as PaymentMethod,
      titleEn: "Debit / Credit Card & Net Banking",
      titleBn: "ডেবিট / ক্রেডিট কার্ড ও ইন্টারনেট ব্যাংকিং",
      descEn: "Visa, Mastercard, Amex, City Bank, Brac Bank (SSLCommerz)",
      descBn: "ভিসা, মাস্টারকার্ড বা যে কোন ব্যাংকের ডেবিট/ক্রেডিট কার্ড",
      icon: <CreditCard className="w-5 h-5 text-blue-600" />,
    },
  ];

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 pb-2 border-b border-slate-200 dark:border-slate-800">
        <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
        <h4 className="text-sm font-bold text-slate-900 dark:text-white">
          {language === "bn" ? "পেমেন্ট মাধ্যম নির্বাচন করুন" : "Select Payment Method"}
        </h4>
      </div>

      <div className="space-y-3">
        {METHODS.map((method) => {
          const isSelected = selectedMethod === method.id;
          const info = methods?.find((m) => m.code === method.id);
          const isDisabled = !info || !info.available;

          return (
            <div
              key={method.id}
              onClick={() => !isDisabled && onChange(method.id)}
              aria-disabled={isDisabled}
              className={`${isDisabled ? "opacity-60 cursor-not-allowed" : "cursor-pointer"} p-4 rounded-xl border-2 transition flex items-start justify-between gap-3 ${
                isSelected
                  ? "border-emerald-600 dark:border-emerald-500 bg-emerald-50/50 dark:bg-emerald-950/30 shadow-subtle ring-2 ring-emerald-500/10"
                  : "border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-300 dark:hover:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-850"
              }`}
            >
              <div className="flex items-start gap-3.5">
                <div className="mt-0.5">
                  <input
                    type="radio"
                    name="payment_method"
                    checked={isSelected}
                    disabled={isDisabled}
                    onChange={() => onChange(method.id)}
                    className="w-4 h-4 text-emerald-600 focus:ring-emerald-500 border-slate-300 dark:border-slate-700 cursor-pointer disabled:cursor-not-allowed"
                  />
                </div>

                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-bold text-slate-900 dark:text-white">
                      {language === "bn" ? method.titleBn : method.titleEn}
                    </span>
                    {method.badge && !isDisabled && (
                      <span className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full ${method.badgeColor}`}>
                        {method.badge}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                    {language === "bn" ? method.descBn : method.descEn}
                  </p>
                  {info && !info.available && (
                    <p className="text-[11px] font-semibold text-rose-600 dark:text-rose-400 mt-1" data-testid={`method-reason-${method.id}`}>
                      {reasonText(info.reason, language, codMinOrder)}
                    </p>
                  )}
                </div>
              </div>

              <div className="shrink-0">{method.logo || method.icon}</div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
