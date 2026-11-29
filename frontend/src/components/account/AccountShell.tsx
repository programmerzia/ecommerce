"use client";

/**
 * The frame of a signed-in account page: store header and footer, the account tab strip, a title row, and the
 * "sign in to continue" panel for visitors without a session. Pages render their content as children and only
 * when `user` exists (children are not rendered for a guest).
 */

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogIn } from "lucide-react";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { useAuth } from "@/context/AuthContext";
import { useLocale } from "@/context/LocaleContext";
import { ACCOUNT_LINKS } from "./account-links";

export function AccountNav() {
  const pathname = usePathname() ?? "";
  const { language } = useLocale();
  return (
    <nav aria-label={language === "bn" ? "অ্যাকাউন্ট মেনু" : "Account menu"} className="flex items-center gap-5 overflow-x-auto border-b border-slate-200 dark:border-slate-800">
      {ACCOUNT_LINKS.map((link) => {
        const active = link.href === "/account" ? pathname === "/account" : pathname === link.href || pathname.startsWith(`${link.href}/`);
        return (
          <Link
            key={link.href}
            href={link.href}
            aria-current={active ? "page" : undefined}
            className={`text-sm whitespace-nowrap pb-3 -mb-px border-b-2 transition ${active ? "font-extrabold text-emerald-600 dark:text-emerald-400 border-emerald-600 dark:border-emerald-400" : "font-bold text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white border-transparent"}`}
          >
            {language === "bn" ? link.bn : link.en}
          </Link>
        );
      })}
    </nav>
  );
}

export function AccountShell({
  title,
  subtitle,
  icon,
  action,
  signInPrompt,
  width = "max-w-4xl",
  children,
}: {
  title: string;
  subtitle?: string;
  icon?: React.ReactNode;
  action?: React.ReactNode;
  /** What the sign-in panel says the visitor is about to see. */
  signInPrompt: string;
  width?: string;
  children: React.ReactNode;
}) {
  const { user, isLoading, openLoginModal } = useAuth();
  const { language } = useLocale();
  const bn = language === "bn";

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors">
      <Navbar />
      <main className={`${width} mx-auto px-4 sm:px-6 w-full py-8 flex-1 space-y-6`}>
        <AccountNav />
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-lg font-extrabold flex items-center gap-2">
              {icon} {title}
            </h1>
            {subtitle && <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{subtitle}</p>}
          </div>
          {user && action}
        </div>

        {isLoading ? (
          <div className="space-y-3" aria-busy="true">
            {[0, 1].map((i) => (
              <div key={i} className="h-24 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 animate-pulse" />
            ))}
          </div>
        ) : !user ? (
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-12 text-center space-y-3">
            <LogIn className="w-10 h-10 text-slate-300 dark:text-slate-600 mx-auto" />
            <p className="font-bold text-sm">{signInPrompt}</p>
            <button onClick={openLoginModal} className="bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs px-4 py-2.5 rounded-xl transition">
              {bn ? "সাইন ইন" : "Sign in"}
            </button>
          </div>
        ) : (
          children
        )}
      </main>
      <Footer />
    </div>
  );
}
