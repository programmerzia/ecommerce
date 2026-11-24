"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Smartphone,
  Headphones,
  Shirt,
  ShoppingBag,
  Laptop,
  Coffee,
  Briefcase,
  Flame,
  LayoutGrid,
  ChevronDown,
} from "lucide-react";
import { useLocale } from "@/context/LocaleContext";
import { CATEGORIES } from "@/data/mock-products";

const ICON_MAP: Record<string, React.ReactNode> = {
  Smartphone: <Smartphone className="w-4 h-4" />,
  Headphones: <Headphones className="w-4 h-4" />,
  Shirt: <Shirt className="w-4 h-4" />,
  ShoppingBag: <ShoppingBag className="w-4 h-4" />,
  Laptop: <Laptop className="w-4 h-4" />,
  Coffee: <Coffee className="w-4 h-4" />,
  Briefcase: <Briefcase className="w-4 h-4" />,
};

export function CategoryNav() {
  const { language, t } = useLocale();
  const [dropdownOpen, setDropdownOpen] = useState(false);

  return (
    <nav className="bg-white dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800/80 hidden md:block transition-colors duration-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="flex items-center justify-between">
          {/* Mega Dropdown Trigger */}
          <div className="relative">
            <button
              onClick={() => setDropdownOpen(!dropdownOpen)}
              onMouseEnter={() => setDropdownOpen(true)}
              className="flex items-center gap-2.5 bg-slate-100 dark:bg-slate-900 hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-900 dark:text-white px-4 py-2.5 font-bold text-sm transition rounded-t-xl"
            >
              <LayoutGrid className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              <span>{t("categories")}</span>
              <ChevronDown className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
            </button>

            {/* Hover / Click Dropdown Menu */}
            {dropdownOpen && (
              <div
                onMouseLeave={() => setDropdownOpen(false)}
                className="absolute top-full left-0 w-64 bg-white dark:bg-slate-900 shadow-floating border border-slate-200 dark:border-slate-800 rounded-b-2xl z-30 py-2 animate-in fade-in duration-100"
              >
                {CATEGORIES.map((cat) => (
                  <Link
                    key={cat.id}
                    href={`/products?category=${cat.id}`}
                    onClick={() => setDropdownOpen(false)}
                    className="flex items-center justify-between px-4 py-2.5 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 hover:text-emerald-600 dark:hover:text-emerald-400 text-sm font-medium transition"
                  >
                    <div className="flex items-center gap-3">
                      <span className="text-slate-500 dark:text-slate-400">{ICON_MAP[cat.icon]}</span>
                      <span>{language === "bn" ? cat.nameBn : cat.nameEn}</span>
                    </div>
                    <span className="text-xs text-slate-400 bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded-full font-mono">
                      {cat.count}
                    </span>
                  </Link>
                ))}
              </div>
            )}
          </div>

          {/* Quick Category Links Strip */}
          <div className="flex items-center space-x-1 lg:space-x-2 overflow-x-auto py-1">
            {CATEGORIES.slice(0, 6).map((cat) => (
              <Link
                key={cat.id}
                href={`/products?category=${cat.id}`}
                className="flex items-center gap-1.5 text-slate-600 dark:text-slate-400 hover:text-emerald-700 dark:hover:text-emerald-400 hover:bg-slate-50 dark:hover:bg-slate-900 px-3 py-2 rounded-xl text-xs lg:text-sm font-medium transition whitespace-nowrap"
              >
                <span className="text-slate-400 dark:text-slate-500">{ICON_MAP[cat.icon]}</span>
                <span>{language === "bn" ? cat.nameBn : cat.nameEn}</span>
              </Link>
            ))}
          </div>

          {/* Flash Deals Accent Link */}
          <Link
            href="/#flash-sale"
            className="flex items-center gap-1.5 bg-gradient-to-r from-red-600 to-amber-500 text-white font-extrabold text-xs uppercase tracking-wider px-3.5 py-1.5 rounded-full shadow-sm hover:opacity-95 transition whitespace-nowrap active:scale-95"
          >
            <Flame className="w-3.5 h-3.5 animate-bounce" />
            <span>{t("flashSale")}</span>
          </Link>
        </div>
      </div>
    </nav>
  );
}
