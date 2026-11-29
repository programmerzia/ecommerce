/** COD risk review and the phone blocklist (ORD-07). Endpoints: docs/API_CONTRACT.md §5.25. */

import { api, type Paginated } from "./client";
import type { Money } from "./money";
import type { AdminOrderDetail } from "./orders";

export interface OrderRisk {
  decision: "review" | "clear";
  reasons: string[];
  order_total: Money;
  review_threshold: Money;
  reviewed_at: string | null;
  reviewed_by: number | null;
  reviewed_by_name: string | null;
  review_note: string | null;
}

export const RISK_REASON_LABEL: Record<string, string> = {
  cod_value_over_threshold: "Cash on delivery total is above the review threshold",
  phone_blocklisted: "The phone number is on the blocklist",
};

export const riskReasonLabel = (reason: string): string => RISK_REASON_LABEL[reason] ?? reason.replace(/_/g, " ");

export interface BlockedPhone {
  id: number;
  phone: string;
  reason: string | null;
  created_by: number | null;
  created_at: string;
}

const staff = { auth: "staff" as const };

export const adminRisk = {
  /** 409 RISK_REVIEW_NOT_PENDING when the order is not flagged or was already cleared. */
  clearReview: (orderId: string, note?: string) =>
    api.post<AdminOrderDetail>(`/admin/orders/${encodeURIComponent(orderId)}/risk/clear`, note?.trim() ? { note: note.trim() } : {}, staff),
};

export const adminBlockedPhones = {
  list: (query: { q?: string; sort?: string; page?: number; perPage?: number } = {}): Promise<Paginated<BlockedPhone>> =>
    api.paginated<BlockedPhone>("/admin/blocked-phones", {
      ...staff,
      query: { q: query.q?.trim() || undefined, sort: query.sort || undefined, page: query.page && query.page > 1 ? query.page : undefined, per_page: query.perPage ?? 20 },
    }),
  create: (phone: string, reason?: string) => api.post<BlockedPhone>("/admin/blocked-phones", { phone: phone.trim(), ...(reason?.trim() ? { reason: reason.trim() } : {}) }, staff),
  updateReason: (id: number, reason: string | null) => api.patch<BlockedPhone>(`/admin/blocked-phones/${id}`, { reason: reason?.trim() || null }, staff),
  remove: (id: number) => api.delete<null>(`/admin/blocked-phones/${id}`, staff),
};
