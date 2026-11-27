"use client";

import React, { createContext, useContext, useState, useEffect, useCallback } from "react";
import { Customer } from "@/types";
import { ApiCustomer, ApiError, customerAuth, toCustomer } from "@/lib/api";

interface AuthContextType {
  user: Customer | null;
  isLoggedIn: boolean;
  /** True while the session cookie is being exchanged for the profile on first load. */
  isLoading: boolean;
  /** Called after a successful OTP verification. */
  completeLogin: (customer: ApiCustomer) => void;
  updateProfile: (changes: { name?: string; email?: string | null }) => Promise<void>;
  logout: () => Promise<void>;
  isLoginModalOpen: boolean;
  openLoginModal: () => void;
  closeLoginModal: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<Customer | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isLoginModalOpen, setIsLoginModalOpen] = useState<boolean>(false);

  // Restore the session from the httpOnly cookie (FE-09). The proxy clears a dead cookie on 401, so it just ends up signed out.
  useEffect(() => {
    if (!customerAuth.hasSession()) {
      setIsLoading(false);
      return;
    }
    let cancelled = false;
    customerAuth
      .profile()
      .then((profile) => !cancelled && setUser(toCustomer(profile)))
      .catch((e) => {
        if (!cancelled && e instanceof ApiError && e.status === 401) setUser(null);
      })
      .finally(() => !cancelled && setIsLoading(false));
    return () => {
      cancelled = true;
    };
  }, []);

  const completeLogin = useCallback((customer: ApiCustomer) => setUser(toCustomer(customer)), []);

  const updateProfile = useCallback(async (changes: { name?: string; email?: string | null }) => {
    const profile = await customerAuth.updateProfile(changes);
    setUser(toCustomer(profile));
  }, []);

  const logout = useCallback(async () => {
    setUser(null);
    try {
      await customerAuth.logout();
    } catch {
      // the session handler clears the cookie either way
    }
  }, []);

  const openLoginModal = useCallback(() => setIsLoginModalOpen(true), []);
  const closeLoginModal = useCallback(() => setIsLoginModalOpen(false), []);

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoggedIn: !!user,
        isLoading,
        completeLogin,
        updateProfile,
        logout,
        isLoginModalOpen,
        openLoginModal,
        closeLoginModal,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
