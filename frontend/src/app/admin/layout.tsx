"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  ShoppingBag,
  Package,
  Boxes,
  Tag,
  ExternalLink,
  ShieldCheck,
  Menu,
  X,
  Bell,
  Search,
  ChevronRight,
  Truck
} from "lucide-react";
import { useOrders } from "@/context/OrderContext";
import { useLocale } from "@/context/LocaleContext";

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { orders } = useOrders();
  const { language, toggleLanguage } = useLocale();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  const pendingCount = orders.filter(
    (o) => o.orderStatus === "Pending Confirmation" || o.orderStatus === "Pending Payment"
  ).length;

  const NAV_ITEMS = [
    { href: "/admin", label: "Dashboard", labelBn: "ড্যাশবোর্ড", icon: LayoutDashboard },
    {
      href: "/admin/orders",
      label: "Order Pipeline",
      labelBn: "অর্ডার পাইপলাইন",
      icon: ShoppingBag,
      badge: pendingCount > 0 ? pendingCount : undefined,
    },
    { href: "/admin/products", label: "Products Catalog", labelBn: "প্রোডাক্ট ক্যাটালগ", icon: Package },
    { href: "/admin/inventory", label: "Inventory & Stock", labelBn: "ইনভেন্টরি ও স্টক", icon: Boxes },
    { href: "/admin/coupons", label: "Discount Campaigns", labelBn: "ডিসকাউন্ট ক্যাম্পেইন", icon: Tag },
  ];

  return (
    <div className="min-h-screen bg-slate-900 flex text-slate-100 font-sans antialiased">
      {/* Mobile Sidebar Overlay */}
      {isMobileMenuOpen && (
        <div
          className="fixed inset-0 bg-black/60 z-40 lg:hidden"
          onClick={() => setIsMobileMenuOpen(false)}
        />
      )}

      {/* Sidebar Navigation */}
      <aside
        className={`fixed top-0 bottom-0 left-0 z-50 w-64 bg-slate-950 border-r border-slate-800 flex flex-col justify-between transition-transform duration-200 lg:translate-x-0 ${
          isMobileMenuOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="p-5 space-y-6">
          {/* Logo Brand Header */}
          <div className="flex items-center justify-between">
            <Link href="/admin" className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-emerald-500 flex items-center justify-center text-slate-950 font-black text-base shadow-sm">
                V
              </div>
              <div>
                <span className="font-extrabold text-sm tracking-tight text-white block">
                  Vivacom Admin
                </span>
                <span className="text-[10px] font-mono text-emerald-400 font-bold block">
                  Operations Suite
                </span>
              </div>
            </Link>

            <button
              onClick={() => setIsMobileMenuOpen(false)}
              className="lg:hidden p-1.5 text-slate-400 hover:text-white"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Navigation Links */}
          <nav className="space-y-1">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 px-3 block mb-2">
              Management
            </span>
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = pathname === item.href;

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setIsMobileMenuOpen(false)}
                  className={`flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-bold transition ${
                    isActive
                      ? "bg-emerald-500 text-slate-950 shadow-sm"
                      : "text-slate-400 hover:text-white hover:bg-slate-900"
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <Icon className="w-4 h-4" />
                    <span>{language === "bn" ? item.labelBn : item.label}</span>
                  </div>

                  {item.badge !== undefined && (
                    <span
                      className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full ${
                        isActive
                          ? "bg-slate-950 text-white"
                          : "bg-emerald-500/20 text-emerald-400 border border-emerald-500/30"
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Bottom Storefront & Logistics Status */}
        <div className="p-4 border-t border-slate-800/80 space-y-3 bg-slate-950/50">
          <div className="bg-slate-900 p-3 rounded-xl border border-slate-800 text-[11px] space-y-1.5">
            <div className="flex items-center justify-between text-slate-400">
              <span className="flex items-center gap-1.5">
                <Truck className="w-3.5 h-3.5 text-emerald-400" />
                Carrier APIs
              </span>
              <span className="text-[10px] font-bold text-emerald-400">Connected</span>
            </div>
            <p className="text-slate-400 text-[10px]">
              Steadfast • Pathao • REDX Sandboxes Ready
            </p>
          </div>

          <Link
            href="/"
            className="flex items-center justify-center gap-2 w-full bg-slate-900 hover:bg-slate-800 text-slate-300 hover:text-white text-xs font-bold py-2.5 rounded-xl border border-slate-800 transition"
          >
            <span>View Public Storefront</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </Link>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-h-screen bg-slate-950/95">
        {/* Top Header Bar */}
        <header className="sticky top-0 z-30 bg-slate-950/80 backdrop-blur-md border-b border-slate-800 px-4 sm:px-8 py-3.5 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setIsMobileMenuOpen(true)}
              className="lg:hidden p-2 text-slate-400 hover:text-white rounded-lg hover:bg-slate-900"
            >
              <Menu className="w-5 h-5" />
            </button>
            <span className="text-xs font-bold text-slate-400 hidden sm:inline-block">
              Operations Control Panel
            </span>
          </div>

          <div className="flex items-center gap-3">
            {/* Language Switcher */}
            <button
              onClick={toggleLanguage}
              className="bg-slate-900 border border-slate-800 text-slate-300 hover:text-white px-2.5 py-1 rounded-lg text-xs font-bold transition"
            >
              {language === "en" ? "বাংলা" : "EN"}
            </button>

            {/* Admin Avatar */}
            <div className="flex items-center gap-2 pl-2 border-l border-slate-800 text-xs">
              <div className="w-7 h-7 rounded-full bg-emerald-500 text-slate-950 font-bold flex items-center justify-center text-xs">
                OP
              </div>
              <span className="font-bold text-slate-300 hidden md:inline-block">Principal Admin</span>
            </div>
          </div>
        </header>

        {/* Page Body */}
        <main className="p-4 sm:p-8 flex-1">
          {children}
        </main>
      </div>
    </div>
  );
}
