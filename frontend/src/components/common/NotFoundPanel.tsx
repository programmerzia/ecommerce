"use client";

import React from "react";
import Link from "next/link";
import { SearchX } from "lucide-react";
import { useLocale } from "@/context/LocaleContext";

const COPY = {
  product: {
    en: { title: "We could not find that product", body: "It may have been removed or the link is incorrect. Browse the catalogue to find something similar." },
    bn: { title: "পণ্যটি খুঁজে পাওয়া যায়নি", body: "পণ্যটি সরানো হতে পারে অথবা লিংকটি ভুল। অনুরূপ পণ্য দেখতে ক্যাটালগ ব্রাউজ করুন।" },
  },
  category: {
    en: { title: "We could not find that category", body: "It may have been renamed or hidden. Pick another category or browse everything." },
    bn: { title: "ক্যাটাগরিটি খুঁজে পাওয়া যায়নি", body: "ক্যাটাগরিটির নাম পরিবর্তন বা লুকানো হতে পারে। অন্য ক্যাটাগরি বেছে নিন অথবা সব পণ্য দেখুন।" },
  },
  page: {
    en: { title: "Page not found", body: "The page you are looking for does not exist." },
    bn: { title: "পেজটি খুঁজে পাওয়া যায়নি", body: "আপনি যে পেজটি খুঁজছেন সেটি নেই।" },
  },
} as const;

export function NotFoundPanel({ kind }: { kind: keyof typeof COPY }) {
  const { language } = useLocale();
  const copy = COPY[kind][language];

  return (
    <div className="bg-white dark:bg-slate-900 rounded-2xl p-12 text-center border border-slate-200 dark:border-slate-800 space-y-3 transition-colors">
      <div className="mx-auto w-11 h-11 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 flex items-center justify-center">
        <SearchX className="w-5 h-5" />
      </div>
      <p className="text-base font-bold text-slate-800 dark:text-white">{copy.title}</p>
      <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto">{copy.body}</p>
      <div className="flex items-center justify-center gap-3 pt-1">
        <Link href="/products" className="bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs px-4 py-2 rounded-lg transition">
          {language === "bn" ? "সব পণ্য দেখুন" : "Browse all products"}
        </Link>
        <Link href="/" className="text-xs font-bold text-emerald-600 dark:text-emerald-400 hover:underline">
          {language === "bn" ? "হোমে ফিরুন" : "Back to home"}
        </Link>
      </div>
    </div>
  );
}
