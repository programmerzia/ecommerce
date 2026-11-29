/**
 * Admin staff, roles and customers. Endpoints: docs/API_CONTRACT.md §5.21 (staff, roles) and §5.22 (customers).
 * Staff are addressed by numeric id, customers by their ULID.
 */

import { api, ApiError, type Paginated } from "./client";
import type { SavedAddress } from "./addresses";
import type { Money } from "./money";

export interface StaffMember {
  id: number;
  name: string;
  email: string;
  phone: string | null;
  is_active: boolean;
  roles: string[];
  last_login_at: string | null;
  created_at: string;
}

export interface StaffRole {
  id?: number;
  name: string;
  is_built_in?: boolean;
  staff_count?: number;
  permissions: string[];
}

export interface StaffQuery {
  q?: string;
  role?: string;
  /** "" = all */
  isActive?: "" | "1" | "0";
  /** `name`, `email`, `created_at`, `last_login_at`; a leading `-` is descending. */
  sort?: string;
  page?: number;
  perPage?: number;
}

export const MIN_STAFF_PASSWORD = 10;

export interface StaffForm {
  name: string;
  email: string;
  phone: string;
  password: string;
  roles: string[];
}

export const emptyStaffForm = (): StaffForm => ({ name: "", email: "", phone: "", password: "", roles: [] });

export const staffToForm = (s: StaffMember): StaffForm => ({ name: s.name, email: s.email, phone: s.phone ?? "", password: "", roles: s.roles });

export type StaffFormResult = { ok: true; payload: Record<string, unknown> } | { ok: false; errors: Record<string, string> };

/**
 * Create: all of name, email, password. Update: only what changed, and a blank password means "keep it".
 * Roles are not part of the create payload unless the caller may manage roles (`withRoles`).
 */
export function staffFormToPayload(form: StaffForm, original: StaffMember | null, withRoles: boolean): StaffFormResult {
  const errors: Record<string, string> = {};
  const name = form.name.trim();
  const email = form.email.trim();
  const phone = form.phone.trim();
  if (!name) errors.name = "Enter the name.";
  if (!/^\S+@\S+\.\S+$/.test(email)) errors.email = "Enter a valid email address.";
  if (!original && form.password.length < MIN_STAFF_PASSWORD) errors.password = `Use at least ${MIN_STAFF_PASSWORD} characters.`;
  if (original && form.password !== "" && form.password.length < MIN_STAFF_PASSWORD) errors.password = `Use at least ${MIN_STAFF_PASSWORD} characters, or leave it blank to keep the current one.`;
  if (Object.keys(errors).length) return { ok: false, errors };

  if (!original) {
    return {
      ok: true,
      payload: { name, email, ...(phone ? { phone } : {}), password: form.password, ...(withRoles && form.roles.length ? { roles: form.roles } : {}) },
    };
  }

  const payload: Record<string, unknown> = {};
  if (name !== original.name) payload.name = name;
  if (email !== original.email) payload.email = email;
  if (phone !== (original.phone ?? "")) payload.phone = phone || null;
  if (form.password) payload.password = form.password;
  return { ok: true, payload };
}

/** True when the two role lists hold the same names (order does not matter). */
export const sameRoles = (a: string[], b: string[]): boolean => a.length === b.length && [...a].sort().every((r, i) => r === [...b].sort()[i]);

export type StaffFailure = "last_super_admin" | "own_access" | "forbidden" | "other";

/** Which rule of §5.21 a failed staff write hit, so the screen can say it in plain words. */
export function classifyStaffError(error: unknown): StaffFailure {
  if (error instanceof ApiError) {
    if (error.code === "LAST_SUPER_ADMIN") return "last_super_admin";
    if (error.code === "CANNOT_CHANGE_OWN_ACCESS") return "own_access";
    if (error.code === "FORBIDDEN" || error.status === 403) return "forbidden";
  }
  return "other";
}

export function staffFailureText(failure: StaffFailure): string | null {
  switch (failure) {
    case "last_super_admin":
      return "This is the only active super admin. Make someone else a super admin first.";
    case "own_access":
      return "You cannot change your own roles or deactivate yourself. Ask another super admin.";
    case "forbidden":
      return "You are not allowed to do this. Only a super admin can grant or remove the super-admin role.";
    default:
      return null;
  }
}

/** "order-manager" -> "Order manager" */
export const roleLabel = (name: string): string => {
  const text = name.replace(/[-_]/g, " ");
  return text.charAt(0).toUpperCase() + text.slice(1);
};

const staff = { auth: "staff" as const };

export const adminStaff = {
  list: (query: StaffQuery = {}): Promise<Paginated<StaffMember>> =>
    api.paginated<StaffMember>("/admin/staff", {
      ...staff,
      query: {
        q: query.q?.trim() || undefined,
        role: query.role || undefined,
        is_active: query.isActive || undefined,
        sort: query.sort || undefined,
        page: query.page && query.page > 1 ? query.page : undefined,
        per_page: query.perPage ?? 20,
      },
    }),
  create: (payload: Record<string, unknown>) => api.post<StaffMember>("/admin/staff", payload, staff),
  update: (id: number, payload: Record<string, unknown>) => api.patch<StaffMember>(`/admin/staff/${id}`, payload, staff),
  setRoles: (id: number, roles: string[]) => api.put<StaffMember>(`/admin/staff/${id}/roles`, { roles }, staff),
  deactivate: (id: number) => api.post<StaffMember>(`/admin/staff/${id}/deactivate`, undefined, staff),
  activate: (id: number) => api.post<StaffMember>(`/admin/staff/${id}/activate`, undefined, staff),
  roles: () => api.get<StaffRole[]>("/admin/roles", staff),
};

// ---------------------------------------------------------------------------
// Customers
// ---------------------------------------------------------------------------

export type CustomerStatus = "active" | "blocked";

export interface AdminCustomerRow {
  id: string;
  name: string | null;
  phone: string;
  email: string | null;
  locale: "en" | "bn";
  status: CustomerStatus;
  phone_verified: boolean;
  /** Orders placed, money spent (cancelled orders excluded) and the last order, read from Orders. */
  orders_count: number;
  total_spent: Money;
  last_order_at: string | null;
  last_login_at: string | null;
  created_at: string;
}

export interface CustomerOrderRow {
  id: string;
  order_number: string;
  status: string;
  payment_method: string;
  grand_total: Money;
  placed_at: string;
}

export interface AdminCustomerDetail extends AdminCustomerRow {
  stats: { orders: number; cancelled_orders: number; total_spent: Money; last_order_at: string | null };
  recent_orders: CustomerOrderRow[];
}

export const customerAddresses = (id: string) => api.get<SavedAddress[]>(`/admin/customers/${encodeURIComponent(id)}/addresses`, { auth: "staff" });

export const MAX_BLOCK_REASON = 500;

/** Block and unblock answer with the customer row only (no stats or orders): the screen keeps what it loaded. */
const body = (reason?: string) => (reason?.trim() ? { reason: reason.trim() } : {});

export const adminCustomers = {
  /** `sort`: `created_at`, `name`, `last_login_at`, `phone`; a leading `-` is descending. */
  list: (query: { q?: string; status?: "" | CustomerStatus; sort?: string; page?: number; perPage?: number } = {}): Promise<Paginated<AdminCustomerRow>> =>
    api.paginated<AdminCustomerRow>("/admin/customers", {
      ...staff,
      query: { q: query.q?.trim() || undefined, status: query.status || undefined, ...(query.sort ? { sort: query.sort } : {}), page: query.page && query.page > 1 ? query.page : undefined, per_page: query.perPage ?? 20 },
    }),
  get: (id: string) => api.get<AdminCustomerDetail>(`/admin/customers/${encodeURIComponent(id)}`, staff),
  orders: (id: string, page = 1, perPage = 20): Promise<Paginated<CustomerOrderRow>> =>
    api.paginated<CustomerOrderRow>(`/admin/customers/${encodeURIComponent(id)}/orders`, { ...staff, query: { page: page > 1 ? page : undefined, per_page: perPage } }),
  block: (id: string, reason?: string) => api.post<AdminCustomerRow>(`/admin/customers/${encodeURIComponent(id)}/block`, body(reason), staff),
  unblock: (id: string, reason?: string) => api.post<AdminCustomerRow>(`/admin/customers/${encodeURIComponent(id)}/unblock`, body(reason), staff),
};
