"use client";

import React from "react";
import { ShieldCheck, RotateCcw, Truck, Banknote } from "lucide-react";
import { useLocale } from "@/context/LocaleContext";

export function TrustBar() {
  const { language } = useLocale();

  const PILLARS = [
    {
      icon: <ShieldCheck className="w-6 h-6 text-emerald-600" />,
      titleEn: "100% Authentic Products",
      titleBn: "১০০% আসল পণ্যের নিশ্চয়তা",
      descEn: "Direct from authorized distributors with warranty",
      descBn: "অনুমোদিত ডিস্ট্রিবিউটর থেকে অফিসিয়াল ওয়ারেন্টি",
    },
    {
      icon: <RotateCcw className="w-6 h-6 text-emerald-600" />,
      titleEn: "7-Day Easy Return",
      titleBn: "৭ দিনের সহজ রিটার্ন পলিসি",
      descEn: "Doorstep pickup for defective/damaged items",
      descBn: "ত্রুটিপূর্ণ পণ্যে দ্রুত পিকআপ ও নিশ্চিত সমাধান",
    },
    {
      icon: <Truck className="w-6 h-6 text-emerald-600" />,
      titleEn: "Fast Nationwide Delivery",
      titleBn: "সারাদেশে দ্রুত ডেলিভারি",
      descEn: "Inside Dhaka in 24h · Outside Dhaka 48-72h",
      descBn: "ঢাকায় ২৪ ঘণ্টায় · ঢাকার বাইরে ৪৮-৭২ ঘণ্টায়",
    },
    {
      icon: <Banknote className="w-6 h-6 text-emerald-600" />,
      titleEn: "Cash on Delivery & MFS",
      titleBn: "ক্যাশ অন ডেলিভারি ও এমএফএস",
      descEn: "Pay on delivery or instant bKash / Nagad",
      descBn: "পণ্য হাতে পেয়ে পেমেন্ট অথবা বিকাশ/নগদে সুবিধা",
    },
  ];

  return (
    <section className="bg-slate-100/80 border-y border-slate-200 py-6 my-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {PILLARS.map((pillar, idx) => (
            <div key={idx} className="flex items-start gap-3.5 bg-white p-4 rounded-xl border border-slate-200 shadow-subtle">
              <div className="p-2.5 rounded-lg bg-emerald-50 shrink-0">
                {pillar.icon}
              </div>
              <div>
                <h4 className="text-sm font-bold text-slate-900">
                  {language === "bn" ? pillar.titleBn : pillar.titleEn}
                </h4>
                <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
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
