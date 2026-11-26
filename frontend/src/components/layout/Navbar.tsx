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
  Menu,
  X,
  Sparkles,
  ChevronRight,
  ChevronDown,
  MapPin,
  Zap,
  LogOut,
  TrendingUp
} from "lucide-react";
import { useLocale } from "@/context/LocaleContext";
import { useCart } from "@/context/CartContext";
import { useAuth } from "@/context/AuthContext";
import { ThemeToggle } from "@/components/common/ThemeToggle";
import { useToast } from "@/components/common/ToastProvider";
import { catalog, localized, PLACEHOLDER_IMAGE, type ApiSuggestion } from "@/lib/api/catalog";
import { formatMoney } from "@/lib/api/money";
import { formatPrice } from "@/lib/formatters";
import { useCategories } from "@/lib/use-catalog";

const QUICK_DISTRICTS = [
  { name: "Dhaka", bn: "ঢাকা", fee: 60, eta: "Same-Day / 3-6 Hrs" },
  { name: "Gazipur", bn: "গাজীপুর", fee: 120, eta: "24 Hours" },
  { name: "Narayanganj", bn: "নারায়ণগঞ্জ", fee: 120, eta: "24 Hours" },
  { name: "Chattogram", bn: "চট্টগ্রাম", fee: 120, eta: "24-48 Hours" },
  { name: "Sylhet", bn: "সিলেট", fee: 120, eta: "24-48 Hours" },
  { name: "Rajshahi", bn: "রাজশাহী", fee: 120, eta: "24-48 Hours" },
  { name: "Khulna", bn: "খুলনা", fee: 120, eta: "24-48 Hours" },
  { name: "Cumilla", bn: "কুমিল্লা", fee: 120, eta: "24-48 Hours" },
];

const TRENDING_TERMS = ["Galaxy S24", "Jamdani", "Keychron", "Anker", "Panjabi"];

/** Search suggestions wait for the shopper to stop typing, and need at least this many characters (API minimum). */
const SUGGEST_DEBOUNCE_MS = 250;
const SUGGEST_MIN_CHARS = 2;
const SUGGEST_LIMIT = 5;

export function Navbar() {
  const { language, toggleLanguage, t, deliveryDistrict, setDeliveryDistrict, isInsideDhaka } = useLocale();
  const { itemCount, subtotal, openDrawer, setDeliveryFee } = useCart();
  const { user, openLoginModal, logout } = useAuth();
  const router = useRouter();

  const [searchQuery, setSearchQuery] = useState("");
  const [searchCat, setSearchCat] = useState("all");
  const [isSearchCatOpen, setIsSearchCatOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isLocationOpen, setIsLocationOpen] = useState(false);
  const [isAccountOpen, setIsAccountOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const searchRef = useRef<HTMLDivElement>(null);
  const locationRef = useRef<HTMLDivElement>(null);

  const toast = useToast();
  const { data: categoryTree } = useCategories();
  const SEARCH_CATEGORIES = [
    { id: "all", en: "All Categories", bn: "সকল ক্যাটাগরি" },
    ...(categoryTree ?? []).map((c) => ({ id: c.slug, en: c.name_en, bn: c.name_bn })),
  ];

  // Suggestions from the API, debounced; a newer keystroke cancels the request in flight
  const [searchResults, setSearchResults] = useState<ApiSuggestion[]>([]);
  useEffect(() => {
    const term = searchQuery.trim();
    if (term.length < SUGGEST_MIN_CHARS) {
      setSearchResults([]);
      return;
    }
    const controller = new AbortController();
    const timer = setTimeout(() => {
      // The suggest endpoint has no category scope: when one is chosen, ask the list for a few matches in it
      const request =
        searchCat === "all"
          ? catalog.suggest(term, controller.signal).then((r) => r.products)
          : catalog
              .products({ q: term, category: searchCat, brands: [], attrs: {}, perPage: SUGGEST_LIMIT })
              .then((r) => r.items.map((p) => ({ id: p.id, slug: p.slug, name_en: p.name_en, name_bn: p.name_bn, thumbnail_url: p.thumbnail_url, selling_price: p.selling_price, max_price: p.max_price })));
      request
        .then((items) => !controller.signal.aborted && setSearchResults(items.slice(0, SUGGEST_LIMIT)))
        .catch((e) => {
          if (controller.signal.aborted) return;
          setSearchResults([]);
          toast.error(e);
        });
    }, SUGGEST_DEBOUNCE_MS);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchQuery, searchCat]);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (searchRef.current && !searchRef.current.contains(event.target as Node)) {
        setIsSearchOpen(false);
        setIsSearchCatOpen(false);
      }
      if (locationRef.current && !locationRef.current.contains(event.target as Node)) {
        setIsLocationOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleSelectDistrict = (districtName: string, fee: number) => {
    setDeliveryDistrict(districtName);
    setDeliveryFee(fee);
    setIsLocationOpen(false);
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      setIsSearchOpen(false);
      const catParam = searchCat !== "all" ? `&category=${searchCat}` : "";
      router.push(`/products?q=${encodeURIComponent(searchQuery.trim())}${catParam}`);
    }
  };

  return (
    <header className="sticky top-0 z-40 bg-white dark:bg-slate-950/95 backdrop-blur-md shadow-subtle border-b border-slate-200 dark:border-slate-800/80 transition-colors duration-200">
      {/* Slim Modern Campaign Strip (No phone number clutter) */}
      <div className="bg-emerald-700 dark:bg-emerald-950 text-white text-[11px] py-1 border-b border-emerald-600/40 dark:border-emerald-900">
        <div className="store-container flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 truncate font-medium">
            <span className="inline-flex items-center gap-1.5">
              <Sparkles className="w-3 h-3 text-emerald-200 shrink-0" />
              {language === "bn"
                ? "২,৫০০+ টাকার অর্ডারে ফ্রি ডেলিভারি (কোড: FREESHIP) • ৩৬ মাস পর্যন্ত ০% ইএমআই"
                : "Free Delivery on ৳2,500+ (Code: FREESHIP) • Up to 36 Months 0% EMI"}
            </span>
          </div>

          <div className="flex items-center space-x-2.5 shrink-0">
            <button
              onClick={toggleLanguage}
              className="flex items-center gap-1 bg-white/15 hover:bg-white/25 text-white px-2 py-0.5 rounded text-[11px] font-bold transition"
              title="Toggle English / বাংলা"
            >
              <Globe className="w-3 h-3" />
              <span>{language === "en" ? "বাংলা" : "English"}</span>
            </button>

            <Link
              href="/admin"
              className="hidden sm:inline-flex items-center gap-1 bg-slate-950/35 hover:bg-slate-950/55 text-emerald-100 px-2.5 py-0.5 rounded font-bold text-[11px] transition"
            >
              <ShieldCheck className="w-3 h-3 text-emerald-300" />
              <span>{t("adminPortal")}</span>
            </Link>
          </div>
        </div>
      </div>

      {/* Main Navigation Header */}
      <div className="store-container py-3">
        <div className="flex items-center justify-between gap-3 lg:gap-6">
          {/* Logo, Mobile Menu & Arogga-style Deliver-To Selector */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="lg:hidden p-1.5 rounded-lg text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              aria-label="Toggle menu"
            >
              {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>

            <Link href="/" className="flex items-center gap-2.5 group shrink-0">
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

            {/* Arogga-style "Deliver to" Location Pill */}
            <div ref={locationRef} className="relative hidden xl:block">
              <button
                type="button"
                onClick={() => setIsLocationOpen((prev) => !prev)}
                className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-100/90 dark:bg-slate-900 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 border border-slate-200/80 dark:border-slate-800 hover:border-emerald-300 dark:hover:border-emerald-700 transition text-left"
              >
                <MapPin className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <div className="leading-tight">
                  <span className="block text-[10px] font-medium text-slate-500 dark:text-slate-400">
                    {language === "bn" ? "ডেলিভারি এলাকা" : "Deliver to"}
                  </span>
                  <span className="flex items-center gap-1 text-xs font-extrabold text-slate-900 dark:text-white">
                    {deliveryDistrict}
                    <span className="text-[10px] font-mono font-bold text-emerald-600 dark:text-emerald-400">
                      (৳{isInsideDhaka ? "60" : "120"})
                    </span>
                    <ChevronDown className="w-3 h-3 text-slate-400" />
                  </span>
                </div>
              </button>

              {isLocationOpen && (
                <div className="absolute top-full left-0 mt-2 w-72 bg-white dark:bg-slate-900 rounded-2xl shadow-floating border border-slate-200 dark:border-slate-800 overflow-hidden z-50 animate-in fade-in duration-150">
                  <div className="px-3.5 py-2.5 bg-slate-50 dark:bg-slate-950/60 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-800 dark:text-white">
                      {language === "bn" ? "জেলা নির্বাচন করুন" : "Select Delivery District"}
                    </span>
                    <span className="text-[10px] font-semibold text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                      <Zap className="w-3 h-3" /> Live Fee
                    </span>
                  </div>
                  <div className="p-1.5 max-h-64 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/60">
                    {QUICK_DISTRICTS.map((dist) => {
                      const active = deliveryDistrict === dist.name;
                      return (
                        <button
                          key={dist.name}
                          type="button"
                          onClick={() => handleSelectDistrict(dist.name, dist.fee)}
                          className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs transition ${
                            active
                              ? "bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 font-bold"
                              : "hover:bg-slate-50 dark:hover:bg-slate-800/70 text-slate-700 dark:text-slate-300"
                          }`}
                        >
                          <div>
                            <span className="block font-bold">
                              {language === "bn" ? dist.bn : dist.name}
                            </span>
                            <span className="text-[10px] text-slate-400 dark:text-slate-500">
                              {dist.eta}
                            </span>
                          </div>
                          <span className="font-mono font-extrabold text-[11px] px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200">
                            ৳{dist.fee}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Pickaboo-style Category-Scoped Search Bar */}
          <div ref={searchRef} className="flex-1 max-w-3xl relative hidden md:block">
            <form
              onSubmit={handleSearchSubmit}
              className="flex items-center bg-slate-100 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-700/80 focus-within:border-emerald-600 dark:focus-within:border-emerald-500 focus-within:bg-white dark:focus-within:bg-slate-900 focus-within:ring-2 focus-within:ring-emerald-500/20 rounded-full p-1 transition"
            >
              {/* Custom Sleek Category Scope Selector (Replaces OS select) */}
              <div className="relative hidden lg:block">
                <button
                  type="button"
                  onClick={() => {
                    setIsSearchCatOpen((prev) => !prev);
                    setIsSearchOpen(false);
                  }}
                  className="flex items-center gap-1.5 text-xs font-bold text-slate-700 dark:text-slate-200 hover:text-emerald-600 dark:hover:text-emerald-400 pl-3.5 pr-3 py-2 border-r border-slate-200 dark:border-slate-700 transition whitespace-nowrap"
                >
                  <span>
                    {language === "bn"
                      ? SEARCH_CATEGORIES.find((c) => c.id === searchCat)?.bn
                      : SEARCH_CATEGORIES.find((c) => c.id === searchCat)?.en}
                  </span>
                  <ChevronDown className={`w-3.5 h-3.5 text-slate-400 transition-transform ${isSearchCatOpen ? "rotate-180" : ""}`} />
                </button>

                {isSearchCatOpen && (
                  <div className="absolute left-0 top-full mt-2 w-60 bg-white dark:bg-slate-900 rounded-2xl shadow-floating border border-slate-200 dark:border-slate-800 p-1.5 z-50 animate-in fade-in duration-150">
                    {SEARCH_CATEGORIES.map((cat) => {
                      const active = searchCat === cat.id;
                      return (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() => {
                            setSearchCat(cat.id);
                            setIsSearchCatOpen(false);
                          }}
                          className={`w-full text-left px-3 py-2 rounded-xl text-xs font-semibold flex items-center justify-between transition ${
                            active
                              ? "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 font-bold"
                              : "text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                          }`}
                        >
                          <span>{language === "bn" ? cat.bn : cat.en}</span>
                          {active && <span className="w-2 h-2 rounded-full bg-emerald-500" />}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              <input
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setIsSearchOpen(true);
                }}
                onFocus={() => setIsSearchOpen(true)}
                placeholder={t("searchPlaceholder")}
                className="flex-1 bg-transparent text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 px-3.5 py-1.5 text-sm outline-none min-w-0"
              />

              <button
                type="submit"
                className="px-4 py-2 rounded-full bg-emerald-600 hover:bg-emerald-500 dark:bg-emerald-500 dark:hover:bg-emerald-400 text-white dark:text-slate-950 font-bold text-xs flex items-center gap-1.5 transition active:scale-95 shrink-0"
                aria-label="Search"
              >
                <Search className="w-3.5 h-3.5" />
                <span className="hidden xl:inline">{language === "bn" ? "খুঁজুন" : "Search"}</span>
              </button>
            </form>

            {/* Trending Searches when empty & focused */}
            {isSearchOpen && !searchQuery.trim() && (
              <div className="absolute top-full left-0 right-0 mt-2 bg-white dark:bg-slate-900 rounded-2xl shadow-floating border border-slate-200 dark:border-slate-800 p-3.5 z-50 animate-in fade-in duration-150">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 flex items-center gap-1.5 mb-2.5">
                  <TrendingUp className="w-3.5 h-3.5 text-emerald-500" />
                  {language === "bn" ? "জনপ্রিয় অনুসন্ধান" : "Trending Searches"}
                </p>
                <div className="flex flex-wrap gap-2">
                  {TRENDING_TERMS.map((term) => (
                    <button
                      key={term}
                      type="button"
                      onClick={() => {
                        setSearchQuery(term);
                        setIsSearchOpen(false);
                        router.push(`/products?q=${encodeURIComponent(term)}`);
                      }}
                      className="text-xs font-semibold px-3 py-1.5 rounded-full bg-slate-100 dark:bg-slate-800 hover:bg-emerald-50 dark:hover:bg-emerald-950/50 text-slate-700 dark:text-slate-300 hover:text-emerald-700 dark:hover:text-emerald-300 border border-slate-200/70 dark:border-slate-700 transition"
                    >
                      {term}
                    </button>
                  ))}
                </div>
              </div>
            )}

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
                          src={product.thumbnail_url ?? PLACEHOLDER_IMAGE}
                          alt={product.name_en}
                          fill
                          className="object-cover group-hover:scale-105 transition-transform"
                        />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-bold text-slate-900 dark:text-white truncate group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition">
                          {localized(product, language)}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">{product.max_price.amount > product.selling_price.amount ? (language === "bn" ? "শুরু" : "From") : ""}</p>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="text-sm font-mono font-black text-emerald-600 dark:text-emerald-400">
                          {formatMoney(product.selling_price, language)}
                        </p>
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

            {/* User Account / Phone Login Button */}
            {user ? (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setIsAccountOpen((prev) => !prev)}
                  className="flex items-center gap-1.5 text-slate-700 dark:text-slate-200 hover:text-emerald-600 dark:hover:text-emerald-400 px-2.5 sm:px-3 py-1.5 rounded-xl text-sm font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200/80 dark:border-slate-800 transition"
                >
                  <div className="w-6 h-6 rounded-full bg-emerald-600 text-white text-[11px] font-black flex items-center justify-center">
                    {(user.name || "C").charAt(0).toUpperCase()}
                  </div>
                  <span className="hidden sm:inline max-w-[90px] truncate">{(user.name || "Account").split(" ")[0]}</span>
                  <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                </button>

                {isAccountOpen && (
                  <div
                    onMouseLeave={() => setIsAccountOpen(false)}
                    className="absolute right-0 top-full mt-2 w-56 bg-white dark:bg-slate-900 rounded-2xl shadow-floating border border-slate-200 dark:border-slate-800 overflow-hidden z-50 animate-in fade-in duration-150"
                  >
                    <div className="px-4 py-3 bg-slate-50 dark:bg-slate-950/60 border-b border-slate-100 dark:border-slate-800">
                      <p className="text-xs font-extrabold text-slate-900 dark:text-white truncate">{user.name}</p>
                      <p className="text-[11px] font-mono text-emerald-600 dark:text-emerald-400">{user.phone}</p>
                    </div>
                    <div className="p-1.5 space-y-0.5 text-xs font-semibold">
                      <Link
                        href="/account"
                        onClick={() => setIsAccountOpen(false)}
                        className="block px-3 py-2 rounded-xl text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        {language === "bn" ? "আমার অ্যাকাউন্ট" : "Account Overview"}
                      </Link>
                      <Link
                        href="/account/orders"
                        onClick={() => setIsAccountOpen(false)}
                        className="block px-3 py-2 rounded-xl text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        {language === "bn" ? "অর্ডার হিস্ট্রি" : "Order History"}
                      </Link>
                      <Link
                        href="/account/wishlist"
                        onClick={() => setIsAccountOpen(false)}
                        className="block px-3 py-2 rounded-xl text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        {language === "bn" ? "উইশলিস্ট" : "Saved Wishlist"}
                      </Link>
                      <button
                        type="button"
                        onClick={() => {
                          logout();
                          setIsAccountOpen(false);
                        }}
                        className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-left"
                      >
                        <LogOut className="w-3.5 h-3.5" />
                        <span>{language === "bn" ? "লগআউট" : "Sign Out"}</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <button
                type="button"
                onClick={openLoginModal}
                className="flex items-center gap-1.5 bg-emerald-50 dark:bg-emerald-950/50 hover:bg-emerald-600 dark:hover:bg-emerald-500 text-emerald-700 dark:text-emerald-300 hover:text-white dark:hover:text-slate-950 border border-emerald-200 dark:border-emerald-800/60 px-3 sm:px-4 py-2 rounded-full text-xs sm:text-sm font-bold transition active:scale-95"
              >
                <User className="w-4 h-4" />
                <span>{language === "bn" ? "লগইন" : "Login"}</span>
              </button>
            )}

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
