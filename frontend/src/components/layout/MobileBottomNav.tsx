"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, LayoutGrid, Flame, ShoppingCart, User } from "lucide-react";
import { useCart } from "@/context/CartContext";
import { useLocale } from "@/context/LocaleContext";
import { useAuth } from "@/context/AuthContext";

export function MobileBottomNav() {
  const pathname = usePathname();
  const { itemCount, openDrawer } = useCart();
  const { language } = useLocale();
  const { user, openLoginModal } = useAuth();

  if (pathname?.startsWith("/admin")) {
    return null;
  }

  return (
    <nav
      aria-label="Mobile Navigation"
      className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-slate-950/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 px-2 py-1.5 shadow-[0_-4px_20px_-4px_rgba(0,0,0,0.08)]"
    >
      <div className="grid grid-cols-5 items-center text-[10px] font-bold">
        <Link
          href="/"
          className={`flex flex-col items-center gap-0.5 py-1 rounded-xl transition ${
            pathname === "/"
              ? "text-emerald-600 dark:text-emerald-400"
              : "text-slate-500 dark:text-slate-400"
          }`}
        >
          <Home className="w-5 h-5" />
          <span>{language === "bn" ? "হোম" : "Home"}</span>
        </Link>

        <Link
          href="/products"
          className={`flex flex-col items-center gap-0.5 py-1 rounded-xl transition ${
            pathname?.startsWith("/products")
              ? "text-emerald-600 dark:text-emerald-400"
              : "text-slate-500 dark:text-slate-400"
          }`}
        >
          <LayoutGrid className="w-5 h-5" />
          <span>{language === "bn" ? "শপ" : "Shop"}</span>
        </Link>

        <Link
          href="/#flash-sale"
          className="flex flex-col items-center gap-0.5 py-1 rounded-xl text-rose-600 dark:text-rose-400 transition"
        >
          <Flame className="w-5 h-5" />
          <span>{language === "bn" ? "ডিলস" : "Deals"}</span>
        </Link>

        <button
          type="button"
          onClick={openDrawer}
          className="flex flex-col items-center gap-0.5 py-1 rounded-xl text-slate-600 dark:text-slate-300 relative transition"
        >
          <div className="relative">
            <ShoppingCart className="w-5 h-5" />
            {itemCount > 0 && (
              <span className="absolute -top-1.5 -right-2 bg-emerald-600 text-white text-[9px] font-extrabold min-w-[16px] h-4 px-1 rounded-full flex items-center justify-center border border-white dark:border-slate-950">
                {itemCount}
              </span>
            )}
          </div>
          <span>{language === "bn" ? "কার্ট" : "Cart"}</span>
        </button>

        {user ? (
          <Link
            href="/account"
            className={`flex flex-col items-center gap-0.5 py-1 rounded-xl transition ${
              pathname?.startsWith("/account")
                ? "text-emerald-600 dark:text-emerald-400"
                : "text-slate-500 dark:text-slate-400"
            }`}
          >
            <User className="w-5 h-5" />
            <span>{language === "bn" ? "অ্যাকাউন্ট" : "Account"}</span>
          </Link>
        ) : (
          <button
            type="button"
            onClick={openLoginModal}
            className="flex flex-col items-center gap-0.5 py-1 rounded-xl text-emerald-600 dark:text-emerald-400 transition"
          >
            <User className="w-5 h-5" />
            <span>{language === "bn" ? "লগইন" : "Login"}</span>
          </button>
        )}
      </div>
    </nav>
  );
}
