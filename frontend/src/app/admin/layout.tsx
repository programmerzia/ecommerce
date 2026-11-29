"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ExternalLink,
  Menu,
  X,
  Activity,
  LogOut,
  ChevronDown,
  Truck,
} from "lucide-react";
import { adminOrders, adminSupport } from "@/lib/api";
import { useLocale } from "@/context/LocaleContext";
import { ThemeToggle } from "@/components/common/ThemeToggle";
import { StaffProvider, useStaff } from "@/context/StaffContext";
import { findNavItem, NAV_SECTIONS, type NavItem } from "@/components/admin/nav";
import { QuickSearch } from "@/components/admin/QuickSearch";

const LOGIN_PATH = "/admin/login";

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <StaffProvider>
      <AdminGate>{children}</AdminGate>
    </StaffProvider>
  );
}

/** Shows the login page as is; everything else needs a staff session, otherwise it redirects to the login page. */
function AdminGate({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { staff, isLoading } = useStaff();
  const isLoginPage = pathname === LOGIN_PATH;

  useEffect(() => {
    if (!isLoginPage && !isLoading && !staff) router.replace(LOGIN_PATH);
  }, [isLoginPage, isLoading, staff, router]);

  if (isLoginPage) return <>{children}</>;
  if (isLoading || !staff) return <div className="min-h-screen bg-slate-50 dark:bg-slate-950" />;

  return <AdminShell>{children}</AdminShell>;
}

function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { staff, can, logout } = useStaff();
  const { language, toggleLanguage } = useLocale();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  // The badge counts orders waiting for a confirmation call: one cheap query (page size 1, the total is in `meta`).
  const [pendingCount, setPendingCount] = useState(0);
  const canViewOrders = can("orders.view");
  useEffect(() => {
    if (!canViewOrders) return;
    let cancelled = false;
    adminOrders
      .list({ status: "pending_confirmation", perPage: 1 })
      .then((r) => !cancelled && setPendingCount(r.meta.total))
      .catch(() => {
        // no badge when the count cannot be read; the orders page shows the real error
      });
    return () => {
      cancelled = true;
    };
  }, [canViewOrders, pathname]);

  // The Support badge counts open tickets: one light request (page size 1; the count is in the status counts), refreshed on navigation.
  const [openTickets, setOpenTickets] = useState(0);
  const canViewSupport = can("support.view");
  useEffect(() => {
    if (!canViewSupport) return;
    let cancelled = false;
    adminSupport
      .list({ status: "open", perPage: 1 })
      .then((r) => !cancelled && setOpenTickets(r.counts.open))
      .catch(() => {
        // no badge when the count cannot be read; the support page shows the real error
      });
    return () => {
      cancelled = true;
    };
  }, [canViewSupport, pathname]);

  // Sections and items live in components/admin/nav.ts. `permission` is the one a staff member needs to see the item; the API enforces the real check.
  const badgeFor = (item: NavItem) => {
    const count = item.badgeKey === "pendingOrders" ? pendingCount : item.badgeKey === "openTickets" ? openTickets : 0;
    return count > 0 ? count : undefined;
  };
  const current = findNavItem(pathname);
  const canOpenCurrentPage = !current?.item.permission || can(current.item.permission);
  const visibleSections = NAV_SECTIONS.map((section) => ({ ...section, items: section.items.filter((item) => !item.permission || can(item.permission)) })).filter((section) => section.items.length > 0);
  const allVisibleItems = visibleSections.flatMap((section) => section.items);

  // Collapsed sections are remembered per browser; the section of the current page is always open.
  const [collapsed, setCollapsed] = useState<string[]>([]);
  useEffect(() => {
    try {
      setCollapsed(JSON.parse(window.localStorage.getItem("bd_admin_nav_collapsed") ?? "[]"));
    } catch {
      // storage unavailable: everything stays open
    }
  }, []);
  const toggleSection = (id: string) =>
    setCollapsed((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      try {
        window.localStorage.setItem("bd_admin_nav_collapsed", JSON.stringify(next));
      } catch {
        // not persisted
      }
      return next;
    });

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex text-slate-900 dark:text-slate-100 font-sans antialiased transition-colors duration-200">
      {/* Mobile Sidebar Overlay */}
      {isMobileMenuOpen && (
        <div
          className="fixed inset-0 bg-black/60 z-40 lg:hidden"
          onClick={() => setIsMobileMenuOpen(false)}
        />
      )}

      {/* Sidebar Navigation */}
      <aside
        className={`print:hidden fixed top-0 bottom-0 left-0 z-50 w-64 bg-white dark:bg-slate-950 border-r border-slate-200 dark:border-slate-800 flex flex-col justify-between overflow-y-auto transition-transform duration-200 lg:translate-x-0 ${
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
                <span className="font-extrabold text-sm tracking-tight text-slate-900 dark:text-white block">
                  Vivacom Admin
                </span>
                <span className="text-[10px] font-mono text-emerald-600 dark:text-emerald-400 font-bold block">
                  Operations Suite
                </span>
              </div>
            </Link>

            <button
              onClick={() => setIsMobileMenuOpen(false)}
              className="lg:hidden p-1.5 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Navigation Links */}
          <nav className="space-y-1" aria-label="Admin">
            {visibleSections.map((section) => {
              const SectionIcon = section.icon;
              const hasCurrent = current?.section.id === section.id;
              const isOpen = section.items.length === 1 && section.id === "overview" ? true : hasCurrent || !collapsed.includes(section.id);
              const single = section.items.length === 1 && section.items[0].label === section.label;
              if (single) {
                // a section with a single page of the same name (Dashboard) is just a link
                const item = section.items[0];
                const Icon = item.icon;
                const isActive = current?.item.href === item.href;
                return (
                  <Link key={section.id} href={item.href} onClick={() => setIsMobileMenuOpen(false)} className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-bold transition ${isActive ? "bg-emerald-500 text-slate-950 shadow-sm" : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-900"}`}>
                    <Icon className="w-4 h-4" />
                    <span>{language === "bn" ? item.labelBn : item.label}</span>
                  </Link>
                );
              }
              return (
                <div key={section.id} className="pt-2">
                  <button
                    type="button"
                    onClick={() => toggleSection(section.id)}
                    aria-expanded={isOpen}
                    className="w-full flex items-center justify-between px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 hover:text-slate-700 dark:hover:text-slate-300"
                  >
                    <span className="flex items-center gap-2">
                      <SectionIcon className="w-3.5 h-3.5" aria-hidden="true" />
                      {language === "bn" ? section.labelBn : section.label}
                    </span>
                    <ChevronDown className={`w-3.5 h-3.5 transition-transform ${isOpen ? "" : "-rotate-90"}`} aria-hidden="true" />
                  </button>
                  {isOpen && (
                    <div className="space-y-0.5 mt-0.5">
                      {section.items.map((item) => {
                        const Icon = item.icon;
                        const isActive = current?.item.href === item.href;
                        const badge = badgeFor(item);
                        return (
                          <Link
                            key={item.href}
                            href={item.href}
                            onClick={() => setIsMobileMenuOpen(false)}
                            className={`flex items-center justify-between px-3 py-2 rounded-xl text-xs font-bold transition ${
                              isActive ? "bg-emerald-500 text-slate-950 shadow-sm" : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-900"
                            }`}
                          >
                            <div className="flex items-center gap-3">
                              <Icon className="w-4 h-4" />
                              <span>{language === "bn" ? item.labelBn : item.label}</span>
                            </div>
                            {badge !== undefined && (
                              <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full ${isActive ? "bg-slate-950 text-white" : "bg-emerald-500/20 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30"}`}>{badge}</span>
                            )}
                          </Link>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </nav>
        </div>

        {/* Bottom Storefront & Logistics Status */}
        <div className="p-4 border-t border-slate-200 dark:border-slate-800/80 space-y-3 bg-slate-50/50 dark:bg-slate-950/50">
          <div className="bg-white dark:bg-slate-900 p-3 rounded-xl border border-slate-200 dark:border-slate-800 text-[11px] space-y-1.5 shadow-subtle">
            <div className="flex items-center justify-between text-slate-600 dark:text-slate-400">
              <span className="flex items-center gap-1.5 font-bold">
                <Truck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                Carrier APIs
              </span>
              <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-slate-400" />
                Not connected
              </span>
            </div>
            <p className="text-slate-500 dark:text-slate-400 text-[10px]">
              Parcels are booked by hand on each order
            </p>
          </div>

          <Link
            href="/"
            className="flex items-center justify-center gap-2 w-full bg-slate-900 dark:bg-slate-900 hover:bg-slate-800 dark:hover:bg-slate-800 text-white text-xs font-bold py-2.5 rounded-xl border border-slate-800 transition shadow-sm"
          >
            <span>View Public Storefront</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </Link>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 print:pl-0 flex flex-col min-h-screen bg-slate-50 dark:bg-slate-950/95">
        {/* Top Header Bar */}
        <header className="print:hidden sticky top-0 z-30 bg-white/90 dark:bg-slate-950/80 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 px-4 sm:px-8 py-3 flex items-center justify-between transition-colors">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setIsMobileMenuOpen(true)}
              className="lg:hidden p-2 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white rounded-lg hover:bg-slate-100 dark:hover:bg-slate-900"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-slate-800 dark:text-slate-300">
                Operations Control Center
              </span>
              <span className="hidden md:inline-flex items-center gap-1 text-[10px] bg-emerald-100 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-400 px-2 py-0.5 rounded-full font-bold">
                <Activity className="w-3 h-3 animate-pulse" />
                Live Hub
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <QuickSearch items={allVisibleItems} language={language === "bn" ? "bn" : "en"} canViewOrders={canViewOrders} />
            {/* Theme Toggle Button */}
            <ThemeToggle />

            {/* Language Switcher */}
            <button
              onClick={toggleLanguage}
              className="bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white px-2.5 py-1.5 rounded-xl text-xs font-bold transition"
            >
              {language === "en" ? "বাংলা" : "EN"}
            </button>

            {/* Admin Avatar */}
            <div className="flex items-center gap-2 pl-2 border-l border-slate-200 dark:border-slate-800 text-xs">
              <div className="w-8 h-8 rounded-full bg-emerald-500 text-slate-950 font-black flex items-center justify-center text-xs shadow-sm">
                {staff?.name.split(/\s+/).map((part) => part[0]).slice(0, 2).join("").toUpperCase()}
              </div>
              <div className="hidden md:block text-left">
                <span className="font-bold text-slate-900 dark:text-slate-200 block text-xs leading-none">
                  {staff?.name}
                </span>
                <span className="text-[10px] text-slate-500 dark:text-slate-400 font-mono">
                  {staff?.roles.join(", ")}
                </span>
              </div>
            </div>

            <button
              onClick={async () => {
                await logout();
                router.replace(LOGIN_PATH);
              }}
              className="bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white p-1.5 rounded-xl transition"
              title={language === "bn" ? "সাইন আউট" : "Sign out"}
              aria-label={language === "bn" ? "সাইন আউট" : "Sign out"}
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* Page Body */}
        <main className="p-4 sm:p-8 print:p-0 flex-1">
          {canOpenCurrentPage ? (
            children
          ) : (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-8 text-center text-sm font-bold text-slate-700 dark:text-slate-300">
              {language === "bn" ? "এই পাতা দেখার অনুমতি আপনার নেই।" : "You do not have permission to view this page."}
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
