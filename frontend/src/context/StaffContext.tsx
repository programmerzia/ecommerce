"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { ApiError, ApiStaff, can as staffCan, staffAuth } from "@/lib/api";

interface StaffContextType {
  staff: ApiStaff | null;
  /** True while the staff session cookie is being checked with the API. */
  isLoading: boolean;
  /** Whether the signed-in staff member holds the permission, e.g. can("orders.manage"). False when signed out. */
  can: (permission: string) => boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
}

const StaffContext = createContext<StaffContextType | undefined>(undefined);

/** Staff session for the admin area. Separate from the customer session: own httpOnly cookie, own endpoints (/admin/auth/*). */
export function StaffProvider({ children }: { children: React.ReactNode }) {
  const [staff, setStaff] = useState<ApiStaff | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  useEffect(() => {
    if (!staffAuth.hasSession()) {
      setIsLoading(false);
      return;
    }
    let cancelled = false;
    staffAuth
      .me()
      .then((me) => !cancelled && setStaff(me))
      .catch((e) => {
        // 401: the proxy already cleared the cookie. Other failures leave it alone and show the login page.
        if (!cancelled && e instanceof ApiError && e.status === 401) setStaff(null);
      })
      .finally(() => !cancelled && setIsLoading(false));
    return () => {
      cancelled = true;
    };
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    setStaff(await staffAuth.login(email, password));
  }, []);

  const logout = useCallback(async () => {
    setStaff(null);
    try {
      await staffAuth.logout();
    } catch {
      // the session handler clears the cookie either way
    }
  }, []);

  const can = useCallback((permission: string) => staffCan(staff, permission), [staff]);

  return <StaffContext.Provider value={{ staff, isLoading, can, login, logout }}>{children}</StaffContext.Provider>;
}

export function useStaff() {
  const context = useContext(StaffContext);
  if (!context) throw new Error("useStaff must be used within a StaffProvider");
  return context;
}
