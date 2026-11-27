"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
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
  MessageSquare,
  Search,
  ChevronRight,
  Truck,
  Activity,
  CheckCircle2,
  LogOut,
  Users,
  UserCog,
  Settings,
  Image as ImageIcon,
  LayoutGrid,
  FileText,
  PhoneOff
} from "lucide-react";
import { adminOrders } from "@/lib/api";
import { useLocale } from "@/context/LocaleContext";
import { ThemeToggle } from "@/components/common/ThemeToggle";
import { StaffProvider, useStaff } from "@/context/StaffContext";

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

  // `permission` is the one a staff member needs to see the item. The API enforces the real check.
  type NavItem = { href: string; label: string; labelBn: string; icon: typeof LayoutDashboard; permission?: string; badge?: number; group: "Management" | "Content" | "Access" };
  const ALL_NAV_ITEMS: NavItem[] = [
    { href: "/admin", label: "Dashboard", labelBn: "ড্যাশবোর্ড", icon: LayoutDashboard, group: "Management" },
    {
      href: "/admin/orders",
      label: "Order Pipeline",
      labelBn: "অর্ডার পাইপলাইন",
      icon: ShoppingBag,
      permission: "orders.view",
      badge: pendingCount > 0 ? pendingCount : undefined,
      group: "Management",
    },
    { href: "/admin/products", label: "Products Catalog", labelBn: "প্রোডাক্ট ক্যাটালগ", icon: Package, permission: "catalog.view", group: "Management" },
    { href: "/admin/inventory", label: "Inventory & Stock", labelBn: "ইনভেন্টরি ও স্টক", icon: Boxes, permission: "inventory.view", group: "Management" },
    { href: "/admin/notifications", label: "SMS Notifications", labelBn: "এসএমএস নোটিফিকেশন", icon: MessageSquare, permission: "notifications.view", group: "Management" },
    { href: "/admin/coupons", label: "Discount Campaigns", labelBn: "ডিসকাউন্ট ক্যাম্পেইন", icon: Tag, permission: "coupons.view", group: "Management" },
    { href: "/admin/blocked-phones", label: "Blocked Phones", labelBn: "ব্লক করা ফোন", icon: PhoneOff, permission: "orders.view", group: "Management" },
    { href: "/admin/banners", label: "Home Banners", labelBn: "হোম ব্যানার", icon: ImageIcon, permission: "cms.manage", group: "Content" },
    { href: "/admin/home-sections", label: "Home Sections", labelBn: "হোম সেকশন", icon: LayoutGrid, permission: "cms.manage", group: "Content" },
    { href: "/admin/pages", label: "Static Pages", labelBn: "স্ট্যাটিক পেজ", icon: FileText, permission: "cms.manage", group: "Content" },
    { href: "/admin/customers", label: "Customers", labelBn: "কাস্টমার", icon: Users, permission: "customers.view", group: "Access" },
    { href: "/admin/staff", label: "Staff & Roles", labelBn: "স্টাফ ও রোল", icon: UserCog, permission: "staff.view", group: "Access" },
    { href: "/admin/settings", label: "Settings", labelBn: "সেটিংস", icon: Settings, permission: "settings.view", group: "Access" },
  ];
  const currentItem = ALL_NAV_ITEMS.find((item) => item.href !== "/admin" && pathname.startsWith(item.href));
  const GROUP_LABEL_BN = { Management: "ম্যানেজমেন্ট", Content: "কনটেন্ট", Access: "অ্যাক্সেস ও সেটিংস" } as const;
  const canOpenCurrentPage = !currentItem?.permission || can(currentItem.permission);
  const NAV_ITEMS = ALL_NAV_ITEMS.filter((item) => !item.permission || can(item.permission));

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
        className={`fixed top-0 bottom-0 left-0 z-50 w-64 bg-white dark:bg-slate-950 border-r border-slate-200 dark:border-slate-800 flex flex-col justify-between overflow-y-auto transition-transform duration-200 lg:translate-x-0 ${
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
          <nav className="space-y-1">
            {NAV_ITEMS.map((item, index) => {
              const Icon = item.icon;
              const isActive = pathname === item.href;
              const startsGroup = index === 0 || NAV_ITEMS[index - 1].group !== item.group;

              return (
                <React.Fragment key={item.href}>
                  {startsGroup && (
                    <span className={`text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 px-3 block mb-2 ${index === 0 ? "" : "pt-4"}`}>
                      {language === "bn" ? GROUP_LABEL_BN[item.group] : item.group}
                    </span>
                  )}
                  <Link
                    href={item.href}
                    onClick={() => setIsMobileMenuOpen(false)}
                    className={`flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-bold transition ${
                      isActive
                        ? "bg-emerald-500 text-slate-950 shadow-sm"
                        : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-900"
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
                            : "bg-emerald-500/20 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30"
                        }`}
                      >
                        {item.badge}
                      </span>
                    )}
                  </Link>
                </React.Fragment>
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
      <div className="flex-1 lg:pl-64 flex flex-col min-h-screen bg-slate-50 dark:bg-slate-950/95">
        {/* Top Header Bar */}
        <header className="sticky top-0 z-30 bg-white/90 dark:bg-slate-950/80 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 px-4 sm:px-8 py-3 flex items-center justify-between transition-colors">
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
        <main className="p-4 sm:p-8 flex-1">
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
