"use client";

import React, { createContext, useContext, useState, useEffect } from "react";
import { Customer } from "@/types";

interface AuthContextType {
  user: Customer | null;
  isLoggedIn: boolean;
  isAdmin: boolean;
  setIsAdmin: (val: boolean) => void;
  toggleAdminMode: () => void;
  login: (phone: string, name?: string) => void;
  logout: () => void;
  isLoginModalOpen: boolean;
  openLoginModal: () => void;
  closeLoginModal: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<Customer | null>(null);
  const [isAdmin, setIsAdmin] = useState<boolean>(false);
  const [isLoginModalOpen, setIsLoginModalOpen] = useState<boolean>(false);

  useEffect(() => {
    try {
      const savedUser = localStorage.getItem("bd_ecom_user");
      if (savedUser) {
        const parsed = JSON.parse(savedUser);
        if (parsed && typeof parsed === "object" && parsed.phone) {
          setUser({
            id: parsed.id || "cust-1",
            name: parsed.name || "Customer",
            phone: String(parsed.phone),
            email: parsed.email,
          });
        }
      }
      const savedAdmin = localStorage.getItem("bd_ecom_admin_mode");
      if (savedAdmin) {
        setIsAdmin(savedAdmin === "true");
      }
    } catch {
      // fallback
    }
  }, []);

  const login = (phone: string, name = "Customer") => {
    const newUser: Customer = {
      id: `cust-${Date.now()}`,
      name,
      phone,
    };
    setUser(newUser);
    try {
      localStorage.setItem("bd_ecom_user", JSON.stringify(newUser));
    } catch {
      // ignore
    }
  };

  const logout = () => {
    setUser(null);
    try {
      localStorage.removeItem("bd_ecom_user");
    } catch {
      // ignore
    }
  };

  const toggleAdminMode = () => {
    setIsAdmin((prev) => {
      const next = !prev;
      try {
        localStorage.setItem("bd_ecom_admin_mode", String(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const openLoginModal = () => setIsLoginModalOpen(true);
  const closeLoginModal = () => setIsLoginModalOpen(false);

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoggedIn: !!user,
        isAdmin,
        setIsAdmin,
        toggleAdminMode,
        login,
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
