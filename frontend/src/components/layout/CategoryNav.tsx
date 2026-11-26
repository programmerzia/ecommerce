"use client";

import React, { useState } from "react";
import Link from "next/link";
import Image from "next/image";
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
  ChevronRight,
  ArrowRight,
  ShieldCheck,
  Ticket,
} from "lucide-react";
import { useLocale } from "@/context/LocaleContext";
import { CATEGORIES, MOCK_PRODUCTS } from "@/data/mock-products";
import { formatPrice } from "@/lib/formatters";
import { matchesCategory } from "@/lib/catalog";

const ICON_MAP: Record<string, React.ReactNode> = {
  Smartphone: <Smartphone className="w-4 h-4" />,
  Headphones: <Headphones className="w-4 h-4" />,
  Shirt: <Shirt className="w-4 h-4" />,
  ShoppingBag: <ShoppingBag className="w-4 h-4" />,
  Laptop: <Laptop className="w-4 h-4" />,
  Coffee: <Coffee className="w-4 h-4" />,
  Briefcase: <Briefcase className="w-4 h-4" />,
};

interface MegaMenuData {
  subcategories: { en: string; bn: string; query: string }[];
  brands: string[];
}

const MEGAMENU_DATA: Record<string, MegaMenuData> = {
  smartphones: {
    subcategories: [
      { en: "Flagship 5G Smartphones", bn: "ফ্ল্যাগশিপ ৫জি ফোন", query: "smartphones" },
      { en: "Mid-Range & Budget Phones", bn: "মিড-রেঞ্জ স্মার্টফোন", query: "smartphones" },
      { en: "Tablets & iPads", bn: "ট্যাবলেট ও আইপ্যাড", query: "smartphones" },
      { en: "Smartwatches & Bands", bn: "স্মার্টওয়াচ", query: "smartphones" },
      { en: "Fast Chargers & Cables", bn: "ফাস্ট চার্জার", query: "audio" },
      { en: "Official 0% EMI Phones", bn: "০% ইএমআই ফোন", query: "smartphones" },
    ],
    brands: ["Samsung", "Apple", "Xiaomi", "OnePlus", "Google Pixel"],
  },
  audio: {
    subcategories: [
      { en: "ANC Wireless Headphones", bn: "এএনসি হেডফোন", query: "audio" },
      { en: "TWS Earbuds", bn: "টিডব্লিউএস ইয়ারবাডস", query: "audio" },
      { en: "Portable Bluetooth Speakers", bn: "ব্লুটুথ স্পিকার", query: "audio" },
      { en: "GaN Fast Adapters", bn: "ফাস্ট অ্যাডাপ্টার", query: "audio" },
      { en: "Power Banks (20,000mAh)", bn: "পাওয়ার ব্যাংক", query: "audio" },
      { en: "Studio & Gaming Mics", bn: "মাইক্রোফোন", query: "audio" },
    ],
    brands: ["Sony", "Anker", "JBL", "Baseus", "Apple"],
  },
  "mens-fashion": {
    subcategories: [
      { en: "Premium Festive Panjabi", bn: "প্রিমিয়াম পাঞ্জাবি", query: "mens-fashion" },
      { en: "Cotton Casual Shirts", bn: "ক্যাজুয়াল শার্ট", query: "mens-fashion" },
      { en: "Polo & T-Shirts", bn: "পোলো ও টি-শার্ট", query: "mens-fashion" },
      { en: "Denim & Chinos", bn: "জিন্স ও চিনোস", query: "mens-fashion" },
      { en: "Mens Grooming & Perfumes", bn: "পারফিউম ও গ্রুমিং", query: "mens-fashion" },
      { en: "Formal Footwear", bn: "ফরমাল জুতা", query: "leather" },
    ],
    brands: ["Aarong", "Ecstasy", "Sailor", "Yellow", "Apex"],
  },
  "womens-fashion": {
    subcategories: [
      { en: "Dhakai Handloom Jamdani", bn: "ঢাকাই জামদানি শাড়ি", query: "womens-fashion" },
      { en: "Katan & Muslin Silk", bn: "কাতান ও মসলিন শাড়ি", query: "womens-fashion" },
      { en: "Designer 3-Piece & Kurti", bn: "থ্রি-পিস ও কুর্তি", query: "womens-fashion" },
      { en: "Ladies Handbags & Clutches", bn: "হ্যান্ডব্যাগ ও পার্স", query: "womens-fashion" },
      { en: "Skincare & Beauty", bn: "স্কিনকেয়ার ও বিউটি", query: "womens-fashion" },
      { en: "Traditional Jewelry", bn: "ঐতিহ্যবাহী গহনা", query: "womens-fashion" },
    ],
    brands: ["Aarong", "Tangail Tant", "Kay Kraft", "Bata"],
  },
  computers: {
    subcategories: [
      { en: "Mechanical Keyboards", bn: "মেকানিক্যাল কিবোর্ড", query: "computers" },
      { en: "Wireless Gaming Mice", bn: "গেমিং মাউস", query: "computers" },
      { en: "Laptops & Ultrabooks", bn: "ল্যাপটপ ও নোটবুক", query: "computers" },
      { en: "IPS & Gaming Monitors", bn: "মনিটর", query: "computers" },
      { en: "NVMe SSD & RAM", bn: "এসএসডি ও র‍্যাম", query: "computers" },
      { en: "USB-C Hubs & Docks", bn: "ইউএসবি-সি হাব", query: "computers" },
    ],
    brands: ["Keychron", "Logitech", "Apple", "ASUS", "HP"],
  },
  home: {
    subcategories: [
      { en: "Smart Air Purifiers", bn: "এয়ার পিউরিফায়ার", query: "home" },
      { en: "Coffee Makers & Kettles", bn: "কফি মেকার ও কেটলি", query: "home" },
      { en: "Blenders & Grinders", bn: "ব্লেন্ডার ও গ্রাইন্ডার", query: "home" },
      { en: "Smart LED & Lamps", bn: "স্মার্ট লাইট", query: "home" },
    ],
    brands: ["Philips", "Miyako", "Xiaomi", "Walton"],
  },
  leather: {
    subcategories: [
      { en: "Full-Grain Leather Wallets", bn: "লেদার ওয়ালেট", query: "leather" },
      { en: "Executive Office Bags", bn: "অফিস ব্যাগ", query: "leather" },
      { en: "Formal Leather Belts", bn: "লেদার বেল্ট", query: "leather" },
      { en: "Cardholders & Organizers", bn: "কার্ডহোল্ডার", query: "leather" },
    ],
    brands: ["Apex", "Bata", "Leatherina", "Aarong"],
  },
};

export function CategoryNav() {
  const { language, t } = useLocale();
  const [megaOpen, setMegaOpen] = useState(false);
  const [activeCatId, setActiveCatId] = useState<string>(CATEGORIES[0].id);

  const activeCategory = CATEGORIES.find((c) => c.id === activeCatId) || CATEGORIES[0];
  const activeMega = MEGAMENU_DATA[activeCatId] || MEGAMENU_DATA.smartphones;
  const spotlightProduct =
    MOCK_PRODUCTS.find((p) => matchesCategory(p, activeCatId)) || MOCK_PRODUCTS[0];

  return (
    <nav
      onMouseLeave={() => setMegaOpen(false)}
      className="bg-white dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800/80 transition-colors duration-200 relative z-30"
    >
      {/* Desktop MegaMenu Bar */}
      <div className="store-container hidden md:block">
        <div className="flex items-center justify-between">
          {/* Mega Dropdown Trigger */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setMegaOpen((prev) => !prev)}
              onMouseEnter={() => setMegaOpen(true)}
              className={`flex items-center gap-2.5 px-4 py-2.5 font-bold text-sm transition rounded-t-xl ${
                megaOpen
                  ? "bg-emerald-600 text-white"
                  : "bg-slate-100 dark:bg-slate-900 hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-900 dark:text-white"
              }`}
            >
              <LayoutGrid className={`w-4 h-4 ${megaOpen ? "text-white" : "text-emerald-600 dark:text-emerald-400"}`} />
              <span>{t("categories")}</span>
              <ChevronDown className={`w-3.5 h-3.5 transition-transform ${megaOpen ? "rotate-180" : ""}`} />
            </button>
          </div>

          {/* Quick Category Links Strip (Hovering opens MegaMenu on that category!) */}
          <div className="flex items-center space-x-1 lg:space-x-2 overflow-x-auto py-1">
            {CATEGORIES.slice(0, 6).map((cat) => {
              const isHoverActive = megaOpen && activeCatId === cat.id;
              return (
                <Link
                  key={cat.id}
                  href={`/products?category=${cat.id}`}
                  onMouseEnter={() => {
                    setActiveCatId(cat.id);
                    setMegaOpen(true);
                  }}
                  onClick={() => setMegaOpen(false)}
                  className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs lg:text-sm font-semibold transition whitespace-nowrap ${
                    isHoverActive
                      ? "text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/50"
                      : "text-slate-600 dark:text-slate-400 hover:text-emerald-700 dark:hover:text-emerald-400 hover:bg-slate-50 dark:hover:bg-slate-900"
                  }`}
                >
                  <span className={isHoverActive ? "text-emerald-600 dark:text-emerald-400" : "text-slate-400 dark:text-slate-500"}>
                    {ICON_MAP[cat.icon]}
                  </span>
                  <span>{language === "bn" ? cat.nameBn : cat.nameEn}</span>
                </Link>
              );
            })}
          </div>

          {/* Special Offers & Flash Deals Accent Links */}
          <div className="flex items-center gap-2 shrink-0">
            <Link
              href="/offers"
              className="flex items-center gap-1.5 bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60 font-extrabold text-xs px-3 py-1.5 rounded-full transition whitespace-nowrap"
            >
              <Ticket className="w-3.5 h-3.5" />
              <span>{language === "bn" ? "অফার ও কুপন" : "Offers & Coupons"}</span>
            </Link>

            <Link
              href="/#flash-sale"
              className="flex items-center gap-1.5 bg-gradient-to-r from-red-600 to-amber-500 text-white font-extrabold text-xs uppercase tracking-wider px-3.5 py-1.5 rounded-full shadow-sm hover:opacity-95 transition whitespace-nowrap active:scale-95"
            >
              <Flame className="w-3.5 h-3.5 animate-bounce" />
              <span>{t("flashSale")}</span>
            </Link>
          </div>
        </div>

        {/* Full-Width 3-Pane Pickaboo/Arogga MegaMenu Panel */}
        {megaOpen && (
          <div className="absolute left-0 right-0 top-full bg-white dark:bg-slate-900 border-b border-t border-slate-200 dark:border-slate-800 shadow-2xl z-40 animate-in fade-in duration-150">
            <div className="store-container py-5">
              <div className="grid grid-cols-12 gap-6">
                {/* Pane 1: Main Categories List */}
                <div className="col-span-3 border-r border-slate-100 dark:border-slate-800 pr-4 space-y-1">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 px-3 mb-2">
                    {language === "bn" ? "সকল বিভাগ" : "All Departments"}
                  </p>
                  {CATEGORIES.map((cat) => {
                    const active = activeCatId === cat.id;
                    return (
                      <Link
                        key={cat.id}
                        href={`/products?category=${cat.id}`}
                        onMouseEnter={() => setActiveCatId(cat.id)}
                        onClick={() => setMegaOpen(false)}
                        className={`flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-bold transition ${
                          active
                            ? "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300"
                            : "text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/60"
                        }`}
                      >
                        <div className="flex items-center gap-2.5">
                          <span className={active ? "text-emerald-600 dark:text-emerald-400" : "text-slate-400"}>
                            {ICON_MAP[cat.icon]}
                          </span>
                          <span>{language === "bn" ? cat.nameBn : cat.nameEn}</span>
                        </div>
                        <ChevronRight className={`w-3.5 h-3.5 ${active ? "text-emerald-600" : "text-slate-300 dark:text-slate-600"}`} />
                      </Link>
                    );
                  })}
                </div>

                {/* Pane 2: Subcategories & Official Brands */}
                <div className="col-span-6 space-y-5 px-2">
                  <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2.5">
                    <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
                      <span className="text-emerald-600 dark:text-emerald-400">{ICON_MAP[activeCategory.icon]}</span>
                      <span>{language === "bn" ? activeCategory.nameBn : activeCategory.nameEn}</span>
                    </h3>
                    <Link
                      href={`/products?category=${activeCategory.id}`}
                      onClick={() => setMegaOpen(false)}
                      className="text-xs font-bold text-emerald-600 dark:text-emerald-400 hover:underline flex items-center gap-1"
                    >
                      <span>{language === "bn" ? "সব দেখুন" : "Shop All"}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>

                  {/* 2-Column Subcategories */}
                  <div className="grid grid-cols-2 gap-2.5">
                    {activeMega.subcategories.map((sub, i) => (
                      <Link
                        key={i}
                        href={`/products?category=${sub.query}`}
                        onClick={() => setMegaOpen(false)}
                        className="flex items-center gap-2 p-2 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800/60 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:text-emerald-600 dark:hover:text-emerald-400 transition group"
                      >
                        <span className="w-1.5 h-1.5 rounded-full bg-slate-300 dark:bg-slate-600 group-hover:bg-emerald-500 transition" />
                        <span>{language === "bn" ? sub.bn : sub.en}</span>
                      </Link>
                    ))}
                  </div>

                  {/* Top Brands in Category */}
                  <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-2.5 flex items-center gap-1">
                      <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
                      {language === "bn" ? "জনপ্রিয় অফিশিয়াল ব্র্যান্ড" : "Popular Official Brands"}
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {activeMega.brands.map((brand) => (
                        <Link
                          key={brand}
                          href={`/products?q=${encodeURIComponent(brand)}`}
                          onClick={() => setMegaOpen(false)}
                          className="px-3 py-1.5 rounded-full bg-slate-100 dark:bg-slate-800 hover:bg-emerald-600 dark:hover:bg-emerald-500 text-slate-700 dark:text-slate-200 hover:text-white dark:hover:text-slate-950 text-xs font-bold transition"
                        >
                          {brand}
                        </Link>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Pane 3: Featured Product Spotlight Card */}
                <div className="col-span-3">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-2">
                    {language === "bn" ? "সেরা ডিল" : "Category Spotlight"}
                  </p>
                  <Link
                    href={`/products/${spotlightProduct.slug}`}
                    onClick={() => setMegaOpen(false)}
                    className="block rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 overflow-hidden hover:border-emerald-400 dark:hover:border-emerald-600 transition group"
                  >
                    <div className="relative aspect-[4/3] bg-white dark:bg-slate-900 overflow-hidden">
                      <Image
                        src={spotlightProduct.images[0]}
                        alt={spotlightProduct.nameEn}
                        fill
                        className="object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                      {spotlightProduct.discountPercent && (
                        <span className="absolute top-2 left-2 bg-rose-600 text-white text-[10px] font-extrabold px-2 py-0.5 rounded-md">
                          -{spotlightProduct.discountPercent}%
                        </span>
                      )}
                    </div>
                    <div className="p-3 space-y-1">
                      <p className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400 uppercase">
                        {spotlightProduct.brand}
                      </p>
                      <p className="text-xs font-bold text-slate-900 dark:text-white line-clamp-2 group-hover:text-emerald-600 dark:group-hover:text-emerald-400">
                        {language === "bn" ? spotlightProduct.nameBn : spotlightProduct.nameEn}
                      </p>
                      <p className="font-mono font-black text-sm text-emerald-600 dark:text-emerald-400 pt-1">
                        {formatPrice(spotlightProduct.sellingPrice, language)}
                      </p>
                    </div>
                  </Link>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Mobile Horizontal Quick Category Strip */}
      <div className="md:hidden flex items-center gap-2 overflow-x-auto px-4 py-2 no-scrollbar">
        {CATEGORIES.map((cat) => (
          <Link
            key={cat.id}
            href={`/products?category=${cat.id}`}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-slate-100 dark:bg-slate-900 text-slate-700 dark:text-slate-300 border border-slate-200/80 dark:border-slate-800 text-xs font-bold whitespace-nowrap shrink-0"
          >
            <span className="text-emerald-600 dark:text-emerald-400">{ICON_MAP[cat.icon]}</span>
            <span>{language === "bn" ? cat.nameBn : cat.nameEn}</span>
          </Link>
        ))}
      </div>
    </nav>
  );
}
