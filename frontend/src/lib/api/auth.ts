/** Customer sign-in (phone + OTP) and staff sign-in. Endpoints: docs/API_CONTRACT.md §5.1. */

import type { Customer } from "@/types";
import { api, tokenStore } from "./client";

export interface ApiCustomer {
  /** Opaque public id (ULID). There is no numeric customer id on the wire. */
  id: string;
  /** Local format, e.g. 01711223344. */
  phone: string;
  name: string | null;
  email: string | null;
  locale: "en" | "bn";
  phone_verified: boolean;
}

export interface ApiStaff {
  id: number;
  name: string;
  email: string;
  roles: string[];
  /** e.g. "orders.manage". Use to hide menus and buttons; the API enforces the real check. */
  permissions: string[];
}

/** API customer -> the shape the storefront components already use. */
export const toCustomer = (c: ApiCustomer): Customer => ({
  id: c.id,
  name: c.name ?? "",
  phone: c.phone,
  email: c.email ?? undefined,
});

interface LoginResult {
  token: string;
  token_type: "Bearer";
  expires_at: string;
}

export const customerAuth = {
  /** Step 1. Throws ApiError OTP_RATE_LIMITED (errors.retry_after seconds) when requested too often. */
  sendOtp: (phone: string) => api.post<{ expires_in: number }>("/auth/send-otp", { phone }),

  /** Step 2. Creates the account on first use. Throws ApiError OTP_INVALID for a wrong or expired code. */
  async verifyOtp(phone: string, code: string, name?: string): Promise<{ customer: ApiCustomer; isNew: boolean }> {
    const result = await api.post<LoginResult & { customer: ApiCustomer; is_new_customer: boolean }>(
      "/auth/verify-otp",
      { phone, code, name, device_name: "web" },
    );
    tokenStore.set("customer", result.token);
    return { customer: result.customer, isNew: result.is_new_customer };
  },

  profile: () => api.get<ApiCustomer>("/auth/profile", { auth: "customer" }),

  updateProfile: (changes: Partial<Pick<ApiCustomer, "name" | "email" | "locale">>) =>
    api.put<ApiCustomer>("/auth/profile", changes, { auth: "customer" }),

  async logout(): Promise<void> {
    try {
      await api.post("/auth/logout", undefined, { auth: "customer" });
    } finally {
      tokenStore.clear("customer");
    }
  },

  hasSession: () => tokenStore.get("customer") !== null,
};

export const staffAuth = {
  async login(email: string, password: string): Promise<ApiStaff> {
    const result = await api.post<LoginResult & { staff: ApiStaff }>("/admin/auth/login", {
      email,
      password,
      device_name: "admin-web",
    });
    tokenStore.set("staff", result.token);
    return result.staff;
  },

  me: () => api.get<ApiStaff>("/admin/auth/me", { auth: "staff" }),

  async logout(): Promise<void> {
    try {
      await api.post("/admin/auth/logout", undefined, { auth: "staff" });
    } finally {
      tokenStore.clear("staff");
    }
  },

  hasSession: () => tokenStore.get("staff") !== null,
};

/** `can(staff, "orders.manage")` for conditional rendering in the admin. Pure; components use `useStaff().can(permission)`. */
export const can = (staff: ApiStaff | null, permission: string): boolean => staff?.permissions.includes(permission) ?? false;
