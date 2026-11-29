"use client";

import React from "react";
import { ThemeProvider } from "@/context/ThemeContext";
import { LocaleProvider } from "@/context/LocaleContext";
import { CartProvider } from "@/context/CartContext";
import { AuthProvider } from "@/context/AuthContext";
import { WishlistProvider } from "@/context/WishlistContext";
import { ToastProvider } from "@/components/common/ToastProvider";
import { StoreSettingsProvider } from "@/context/StoreSettingsContext";
import type { PublicSettings } from "@/lib/api/settings";
import { PhoneLoginModal } from "@/components/auth/PhoneLoginModal";

export function Providers({ children, settings }: { children: React.ReactNode; settings: PublicSettings }) {
  return (
    <StoreSettingsProvider settings={settings}>
    <ThemeProvider>
      <LocaleProvider>
        <ToastProvider>
        <AuthProvider>
          <CartProvider>
            <WishlistProvider>
              {children}
              <PhoneLoginModal />
            </WishlistProvider>
          </CartProvider>
        </AuthProvider>
        </ToastProvider>
      </LocaleProvider>
    </ThemeProvider>
    </StoreSettingsProvider>
  );
}
