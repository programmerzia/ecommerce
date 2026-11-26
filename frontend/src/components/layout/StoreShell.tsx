import React from "react";
import { Navbar } from "@/components/layout/Navbar";
import { CategoryNav } from "@/components/layout/CategoryNav";
import { Footer } from "@/components/layout/Footer";
import { CartDrawer } from "@/components/commerce/CartDrawer";
import { WhatsAppButton } from "@/components/layout/WhatsAppButton";
import { MobileBottomNav } from "@/components/layout/MobileBottomNav";

interface StoreShellProps {
  children: React.ReactNode;
  /** Classes of the <main> element; each page keeps the spacing it always had. */
  mainClassName?: string;
  /** The mobile bottom bar (home and offers only). */
  mobileNav?: boolean;
}

/** Header, category menu, footer and floating widgets around a storefront page. Used by pages and by their loading/error/not-found states so those look the same. */
export function StoreShell({ children, mainClassName = "store-container py-6 flex-1", mobileNav = false }: StoreShellProps) {
  return (
    <div
      className={`min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors duration-200 ${
        mobileNav ? "pb-16 md:pb-0" : ""
      }`}
    >
      <Navbar />
      <CategoryNav />
      <main className={mainClassName}>{children}</main>
      <CartDrawer />
      <WhatsAppButton />
      <Footer />
      {mobileNav && <MobileBottomNav />}
    </div>
  );
}
