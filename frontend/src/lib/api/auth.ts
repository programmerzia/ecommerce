/** Customer sign-in (phone + OTP) and staff sign-in. Endpoints: docs/API_CONTRACT.md §5.1. */

import type { Customer } from "@/types";
import { api, hasSession, sessionPost } from "./client";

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

/** What the session handlers return: the API's login answer without the token (it is in an httpOnly cookie). */
interface LoginResult {
  expires_at: string | null;
}

export const customerAuth = {
  /** Step 1. Throws ApiError OTP_RATE_LIMITED (errors.retry_after seconds) when requested too often. */
  sendOtp: (phone: string) => api.post<{ expires_in: number }>("/auth/send-otp", { phone }),

  /** Step 2. Creates the account on first use. Throws ApiError OTP_INVALID for a wrong or expired code. */
  async verifyOtp(phone: string, code: string, name?: string): Promise<{ customer: ApiCustomer; isNew: boolean }> {
    const result = await sessionPost<LoginResult & { customer: ApiCustomer; is_new_customer: boolean }>("/customer/verify-otp", {
      phone,
      code,
      name,
    });
    return { customer: result.customer, isNew: result.is_new_customer };
  },

  profile: () => api.get<ApiCustomer>("/auth/profile", { auth: "customer" }),

  updateProfile: (changes: Partial<Pick<ApiCustomer, "name" | "email" | "locale">>) =>
    api.put<ApiCustomer>("/auth/profile", changes, { auth: "customer" }),

  /** Revokes the token upstream and clears the cookie (the handler clears it even when the API is unreachable). */
  logout: async (): Promise<void> => {
    await sessionPost("/customer/logout");
  },

  hasSession: () => hasSession("customer"),
};

export const staffAuth = {
  async login(email: string, password: string): Promise<ApiStaff> {
    const result = await sessionPost<LoginResult & { staff: ApiStaff }>("/staff/login", { email, password });
    return result.staff;
  },

  me: () => api.get<ApiStaff>("/admin/auth/me", { auth: "staff" }),

  logout: async (): Promise<void> => {
    await sessionPost("/staff/logout");
  },

  hasSession: () => hasSession("staff"),
};

/** `can(staff, "orders.manage")` for conditional rendering in the admin. Pure; components use `useStaff().can(permission)`. */
export const can = (staff: ApiStaff | null, permission: string): boolean => staff?.permissions.includes(permission) ?? false;
