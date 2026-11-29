"use client";

import React from "react";
import { ShieldCheck, RotateCcw, Truck, Banknote } from "lucide-react";
import { useLocale } from "@/context/LocaleContext";
import { useStoreSettings } from "@/context/StoreSettingsContext";
import { formatMoney } from "@/lib/api/money";
import { returnWindowText } from "@/lib/api/settings";

export function TrustBar() {
  const { language } = useLocale();
  const settings = useStoreSettings();
  const days = returnWindowText(settings, language);
  const codLimit = settings.cod_limit.amount > 0 ? formatMoney(settings.cod_limit, language) : null;

  const PILLARS = [
    {
      icon: <ShieldCheck className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />,
      titleEn: "100% Authentic Products",
      titleBn: "১০০% আসল পণ্যের নিশ্চয়তা",
      descEn: "Direct from authorized distributors with warranty",
      descBn: "অনুমোদিত ডিস্ট্রিবিউটর থেকে অফিসিয়াল ওয়ারেন্টি",
    },
    {
      icon: <RotateCcw className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />,
      titleEn: days ? `${days}-Day Easy Return` : "Easy Return",
      titleBn: days ? `${days} দিনের সহজ রিটার্ন পলিসি` : "সহজ রিটার্ন পলিসি",
      descEn: "Doorstep pickup for defective/damaged items",
      descBn: "ত্রুটিপূর্ণ পণ্যে দ্রুত পিকআপ ও নিশ্চিত সমাধান",
    },
    {
      icon: <Truck className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />,
      titleEn: "Fast Nationwide Delivery",
      titleBn: "সারাদেশে দ্রুত ডেলিভারি",
      descEn: "Inside Dhaka in 24h · Outside Dhaka 48-72h",
      descBn: "ঢাকায় ২৪ ঘণ্টায় · ঢাকার বাইরে ৪৮-৭২ ঘণ্টায়",
    },
    {
      icon: <Banknote className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />,
      titleEn: "Cash on Delivery & MFS",
      titleBn: "ক্যাশ অন ডেলিভারি ও এমএফএস",
      descEn: "Pay on delivery or instant bKash / Nagad",
      descBn: "পণ্য হাতে পেয়ে পেমেন্ট অথবা বিকাশ/নগদে সুবিধা",
    },
  ];

  return (
    <section className="bg-slate-100/70 dark:bg-slate-900/40 border-y border-slate-200 dark:border-slate-800/80 py-6 my-8 transition-colors">
      <div className="store-container">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
          {PILLARS.map((pillar, idx) => (
            <div
              key={idx}
              className="flex items-start gap-3.5 bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-subtle hover:border-slate-300 dark:hover:border-slate-700 transition"
            >
              <div className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 shrink-0">
                {pillar.icon}
              </div>
              <div>
                <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                  {language === "bn" ? pillar.titleBn : pillar.titleEn}
                </h4>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                  {language === "bn" ? pillar.descBn : pillar.descEn}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
