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
}

const DEFAULT_CUSTOMER: Customer = {
  id: "cust-demo",
  name: "Ziaur Rahman",
  phone: "01712345678",
  email: "ziaur.rahman@example.com",
};

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<Customer | null>(DEFAULT_CUSTOMER);
  const [isAdmin, setIsAdmin] = useState<boolean>(false);

  useEffect(() => {
    try {
      const savedUser = localStorage.getItem("bd_ecom_user");
      if (savedUser) {
        setUser(JSON.parse(savedUser));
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
