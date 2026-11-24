"use client";

import React, { useState, useRef, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Image from "next/image";
import {
  Search,
  ShoppingCart,
  User,
  Package,
  Globe,
  ShieldCheck,
  PhoneCall,
  Menu,
  X,
  Sparkles,
  ChevronRight,
  TrendingUp
} from "lucide-react";
import { useLocale } from "@/context/LocaleContext";
import { useCart } from "@/context/CartContext";
import { useAuth } from "@/context/AuthContext";
import { ThemeToggle } from "@/components/common/ThemeToggle";
import { MOCK_PRODUCTS } from "@/data/mock-products";
import { formatPrice } from "@/lib/formatters";

export function Navbar() {
  const { language, toggleLanguage, t } = useLocale();
  const { itemCount, subtotal, openDrawer } = useCart();
  const { user } = useAuth();
  const router = useRouter();

  const [searchQuery, setSearchQuery] = useState("");
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const searchRef = useRef<HTMLDivElement>(null);

  const searchResults = searchQuery.trim()
    ? MOCK_PRODUCTS.filter(
        (p) =>
          p.nameEn.toLowerCase().includes(searchQuery.toLowerCase()) ||
          p.nameBn.includes(searchQuery) ||
          p.brand.toLowerCase().includes(searchQuery.toLowerCase()) ||
          p.variants.some((v) => v.sku.toLowerCase().includes(searchQuery.toLowerCase()))
      ).slice(0, 5)
    : [];

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (searchRef.current && !searchRef.current.contains(event.target as Node)) {
        setIsSearchOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      setIsSearchOpen(false);
      router.push(`/products?q=${encodeURIComponent(searchQuery.trim())}`);
    }
  };

  return (
    <header className="sticky top-0 z-40 bg-white dark:bg-slate-950/95 backdrop-blur-md shadow-subtle border-b border-slate-200 dark:border-slate-800/80 transition-colors duration-200">
      {/* Top Utility Announcement Bar */}
      <div className="bg-slate-900 text-slate-300 text-xs py-1.5 px-4 sm:px-6">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div className="flex items-center space-x-4">
            <span className="flex items-center gap-1.5 text-slate-200 font-medium">
              <span className="inline-block w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
              {language === "bn" ? "সারা বাংলাদেশে ক্যাশ অন ডেলিভারি ও দ্রুত শিপিং" : "Nationwide Cash on Delivery & Express Delivery Across 64 Districts"}
            </span>
            <span className="hidden md:inline-flex items-center gap-1 text-slate-400">
              <PhoneCall className="w-3.5 h-3.5 text-emerald-400" />
              <span>+880 9612-345678</span>
            </span>
          </div>

          <div className="flex items-center space-x-2.5">
            {/* Theme Switcher in Utility Bar */}
            <ThemeToggle className="scale-90" />

            {/* Language Switcher */}
            <button
              onClick={toggleLanguage}
              className="flex items-center gap-1 bg-slate-800 hover:bg-slate-700 text-white px-2.5 py-1 rounded-md text-xs font-semibold transition"
              title="Toggle English / বাংলা"
            >
              <Globe className="w-3.5 h-3.5 text-emerald-400" />
              <span>{language === "en" ? "বাংলা" : "English"}</span>
            </button>

            {/* Admin Switcher Pill */}
            <Link
              href="/admin"
              className="hidden sm:inline-flex items-center gap-1 bg-emerald-600/30 text-emerald-300 hover:bg-emerald-600/40 border border-emerald-500/30 px-2.5 py-1 rounded-md font-semibold text-xs transition"
            >
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              <span>{t("adminPortal")}</span>
            </Link>
          </div>
        </div>
      </div>

      {/* Main Navigation Header */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3.5">
        <div className="flex items-center justify-between gap-4">
          {/* Logo & Mobile Menu Trigger */}
          <div className="flex items-center gap-3">
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="lg:hidden p-1.5 rounded-lg text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              aria-label="Toggle menu"
            >
              {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>

            <Link href="/" className="flex items-center gap-2.5 group">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-slate-900 via-slate-800 to-emerald-600 dark:from-emerald-500 dark:to-teal-600 flex items-center justify-center text-white font-black text-xl shadow-sm group-hover:scale-105 transition-transform duration-200">
                V
              </div>
              <div className="flex flex-col">
                <span className="font-extrabold text-xl tracking-tight text-slate-900 dark:text-white leading-none">
                  VIVA<span className="text-emerald-600 dark:text-emerald-400">COM</span>
                </span>
                <span className="text-[10px] uppercase font-bold tracking-widest text-slate-500 dark:text-slate-400">
                  Commerce BD
                </span>
              </div>
            </Link>
          </div>

          {/* Search Bar with Live Suggestions */}
          <div ref={searchRef} className="flex-1 max-w-2xl relative hidden md:block">
            <form onSubmit={handleSearchSubmit} className="relative">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setIsSearchOpen(true);
                }}
                onFocus={() => setIsSearchOpen(true)}
                placeholder={t("searchPlaceholder")}
                className="w-full bg-slate-100 dark:bg-slate-900/90 border border-slate-300 dark:border-slate-700/80 focus:border-emerald-600 dark:focus:border-emerald-500 focus:bg-white dark:focus:bg-slate-900 focus:ring-2 focus:ring-emerald-500/20 text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 rounded-full pl-5 pr-12 py-2.5 text-sm transition outline-none"
              />
              <button
                type="submit"
                className="absolute right-1.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-emerald-600 hover:bg-emerald-500 dark:bg-emerald-500 dark:hover:bg-emerald-400 text-white flex items-center justify-center transition active:scale-95"
                aria-label="Search"
              >
                <Search className="w-4 h-4" />
              </button>
            </form>

            {/* Autocomplete Dropdown Preview */}
            {isSearchOpen && searchResults.length > 0 && (
              <div className="absolute top-full left-0 right-0 mt-2 bg-white dark:bg-slate-900 rounded-2xl shadow-floating border border-slate-200 dark:border-slate-800 overflow-hidden z-50 animate-in fade-in duration-150">
                <div className="p-2.5 border-b border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 text-xs font-semibold text-slate-500 dark:text-slate-400 flex justify-between items-center">
                  <span className="flex items-center gap-1.5">
                    <TrendingUp className="w-3.5 h-3.5 text-emerald-500" />
                    <span>{language === "bn" ? "পণ্য পরামর্শ" : "Instant Product Matches"}</span>
                  </span>
                  <span className="font-mono text-[11px]">{searchResults.length} {language === "bn" ? "টি রেজাল্ট" : "items"}</span>
                </div>
                <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-80 overflow-y-auto">
                  {searchResults.map((product) => (
                    <Link
                      key={product.id}
                      href={`/products/${product.slug}`}
                      onClick={() => setIsSearchOpen(false)}
                      className="p-3 flex items-center gap-3 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition group"
                    >
                      <div className="relative w-12 h-12 rounded-lg border border-slate-200 dark:border-slate-700 overflow-hidden shrink-0 bg-slate-100 dark:bg-slate-800">
                        <Image
                          src={product.images[0]}
                          alt={product.nameEn}
                          fill
                          className="object-cover group-hover:scale-105 transition-transform"
                        />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-bold text-slate-900 dark:text-white truncate group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition">
                          {language === "bn" ? product.nameBn : product.nameEn}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">{product.brand} · SKU: {product.variants[0]?.sku}</p>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="text-sm font-mono font-black text-emerald-600 dark:text-emerald-400">
                          {formatPrice(product.sellingPrice, language)}
                        </p>
                        {product.regularPrice > product.sellingPrice && (
                          <p className="text-xs font-mono text-slate-400 line-through">
                            {formatPrice(product.regularPrice, language)}
                          </p>
                        )}
                      </div>
                    </Link>
                  ))}
                </div>
                <Link
                  href={`/products?q=${encodeURIComponent(searchQuery)}`}
                  onClick={() => setIsSearchOpen(false)}
                  className="block p-2.5 text-center text-xs font-bold text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/30 bg-slate-50/50 dark:bg-slate-950/40 border-t border-slate-100 dark:border-slate-800 transition"
                >
                  {language === "bn" ? "সব ফলাফল দেখুন" : "View all search results"} →
                </Link>
              </div>
            )}
          </div>

          {/* Right Header Navigation Icons */}
          <div className="flex items-center space-x-2 sm:space-x-3">
            {/* Theme Toggle Button */}
            <ThemeToggle className="hidden sm:inline-flex" />

            {/* Track Order */}
            <Link
              href="/track-order"
              className="hidden lg:flex items-center gap-1.5 text-slate-700 dark:text-slate-300 hover:text-emerald-600 dark:hover:text-emerald-400 px-3 py-2 rounded-xl text-sm font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 transition"
            >
              <Package className="w-4 h-4 text-slate-500 dark:text-slate-400" />
              <span>{t("trackOrder")}</span>
            </Link>

            {/* User Account */}
            <Link
              href="/account"
              className="flex items-center gap-1.5 text-slate-700 dark:text-slate-300 hover:text-emerald-600 dark:hover:text-emerald-400 p-2 sm:px-3 sm:py-2 rounded-xl text-sm font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 transition"
            >
              <User className="w-5 h-5 text-slate-600 dark:text-slate-400" />
              <span className="hidden sm:inline">
                {user ? user.name.split(" ")[0] : t("myAccount")}
              </span>
            </Link>

            {/* Cart Drawer Button */}
            <button
              onClick={openDrawer}
              className="flex items-center gap-2.5 bg-slate-900 dark:bg-emerald-600 hover:bg-slate-800 dark:hover:bg-emerald-500 text-white pl-3.5 pr-4 py-2 rounded-full font-bold text-sm shadow-sm transition active:scale-95"
              aria-label="Open Cart"
            >
              <div className="relative">
                <ShoppingCart className="w-4 h-4" />
                {itemCount > 0 && (
                  <span className="absolute -top-2.5 -right-2.5 bg-emerald-500 dark:bg-slate-900 text-white font-extrabold text-[10px] w-5 h-5 rounded-full flex items-center justify-center border-2 border-slate-900 dark:border-emerald-600 animate-in zoom-in-50">
                    {itemCount}
                  </span>
                )}
              </div>
              <span className="hidden sm:inline font-mono text-emerald-400 dark:text-white">
                {formatPrice(subtotal, language)}
              </span>
            </button>
          </div>
        </div>

        {/* Mobile Search Bar */}
        <div className="mt-3 md:hidden">
          <form onSubmit={handleSearchSubmit} className="relative">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t("searchPlaceholder")}
              className="w-full bg-slate-100 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white rounded-full pl-4 pr-10 py-2 text-sm outline-none"
            />
            <button
              type="submit"
              className="absolute right-1 top-1/2 -translate-y-1/2 w-7 h-7 rounded-full bg-emerald-600 text-white flex items-center justify-center"
              aria-label="Search"
            >
              <Search className="w-3.5 h-3.5" />
            </button>
          </form>
        </div>
      </div>

      {/* Mobile Drawer Menu */}
      {mobileMenuOpen && (
        <div className="lg:hidden border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 p-4 space-y-3 animate-in slide-in-from-top-2">
          <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
            <span className="text-xs font-bold text-slate-500 dark:text-slate-400">Theme Preference</span>
            <ThemeToggle showLabel />
          </div>

          <Link
            href="/products"
            onClick={() => setMobileMenuOpen(false)}
            className="flex items-center justify-between p-2 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-900 font-medium text-slate-800 dark:text-slate-200"
          >
            <span>{language === "bn" ? "সকল পণ্যসম্ভার" : "All Products Catalog"}</span>
            <ChevronRight className="w-4 h-4 text-slate-400" />
          </Link>
          <Link
            href="/track-order"
            onClick={() => setMobileMenuOpen(false)}
            className="flex items-center justify-between p-2 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-900 font-medium text-slate-800 dark:text-slate-200"
          >
            <span>{t("trackOrder")}</span>
            <ChevronRight className="w-4 h-4 text-slate-400" />
          </Link>
          <Link
            href="/account"
            onClick={() => setMobileMenuOpen(false)}
            className="flex items-center justify-between p-2 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-900 font-medium text-slate-800 dark:text-slate-200"
          >
            <span>{t("myAccount")}</span>
            <ChevronRight className="w-4 h-4 text-slate-400" />
          </Link>
          <Link
            href="/admin"
            onClick={() => setMobileMenuOpen(false)}
            className="flex items-center justify-between p-2 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 font-bold"
          >
            <span>{t("adminPortal")}</span>
            <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          </Link>
        </div>
      )}
    </header>
  );
}
