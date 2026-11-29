/**
 * Admin system screens: delivery zones and the audit trail.
 * Endpoints: docs/API_CONTRACT.md §5.5 (delivery zones: `delivery-zones.view` / `.manage`) and `GET /admin/audit-logs` (`audit-logs.view`).
 */

import { api, type Paginated } from "./client";
import type { DeliveryZone } from "./locations";

const staff = { auth: "staff" as const };

export interface AdminDeliveryZone extends DeliveryZone {
  cod_available: boolean;
  is_active: boolean;
  eta_days: { min: number; max: number };
}

export interface DeliveryZonePatch {
  /** Integer poisha. */
  base_fee?: number;
  eta_min_days?: number;
  eta_max_days?: number;
  cod_available?: boolean;
  is_active?: boolean;
}

export interface AuditLogEntry {
  id: number;
  actor_type: string | null;
  actor_id: number | null;
  action: string;
  subject_type: string | null;
  subject_id: number | null;
  old_values: Record<string, unknown> | null;
  new_values: Record<string, unknown> | null;
  ip: string | null;
  user_agent: string | null;
  request_id: string | null;
  created_at: string;
}

export interface AuditLogQuery {
  action?: string;
  page?: number;
  perPage?: number;
}

/** The audit actions the backend writes today (grep of `Audit::record`), for the filter. Unknown ones can still be typed in the box. */
export const AUDIT_ACTIONS = [
  "attribute.created", "attribute.updated", "attribute.deleted", "attribute_value.created", "attribute_value.updated", "attribute_value.deleted",
  "banner.created", "banner.updated", "banner.deleted", "blocked_phone.created", "blocked_phone.updated", "blocked_phone.deleted",
  "brand.created", "brand.updated", "brand.deleted", "category.created", "category.updated", "category.deleted", "category.reordered",
  "coupon.created", "coupon.updated", "coupon.deleted", "delivery_zone.updated", "home_section.created", "home_section.updated", "home_section.deleted",
  "inventory.adjusted", "inventory.restocked", "inventory.threshold_changed", "notification_template.updated",
  "order.placed", "order.status_changed", "order.note_added", "order.risk_cleared", "order.risk_flagged",
  "page.created", "page.updated", "page.deleted", "payment.created", "payment.status_changed",
  "product.created", "product.updated", "product.deleted", "product_variant.price_changed", "product_image.created", "product_image.updated", "product_image.deleted", "product_image.reordered",
  "shipment.created", "shipment.status_changed", "staff.created", "staff.updated", "staff.roles_changed", "staff.logged_in", "upload.created",
] as const;

export const adminSystem = {
  zones: () => api.get<AdminDeliveryZone[]>("/admin/delivery-zones", staff),
  updateZone: (id: number, patch: DeliveryZonePatch) => api.patch<AdminDeliveryZone>(`/admin/delivery-zones/${id}`, patch, staff),

  auditLogs: (query: AuditLogQuery = {}, signal?: AbortSignal): Promise<Paginated<AuditLogEntry>> =>
    api.paginated<AuditLogEntry>("/admin/audit-logs", { ...staff, query: { action: query.action || undefined, page: query.page, per_page: query.perPage ?? 25 }, signal }),
};

// ---------------------------------------------------------------------------
// Audit log helpers (pure)
// ---------------------------------------------------------------------------

export interface DiffRow {
  field: string;
  before: unknown;
  after: unknown;
  kind: "added" | "removed" | "changed" | "same";
}

/** Field-by-field comparison of the old and new values of an entry. Unchanged fields are kept (kind "same") so the drawer can hide or show them. */
export function diffValues(oldValues: Record<string, unknown> | null, newValues: Record<string, unknown> | null): DiffRow[] {
  const before = oldValues ?? {};
  const after = newValues ?? {};
  const fields = [...new Set([...Object.keys(before), ...Object.keys(after)])];
  return fields.map((field) => {
    const hasBefore = field in before;
    const hasAfter = field in after;
    const same = JSON.stringify(before[field]) === JSON.stringify(after[field]);
    const kind: DiffRow["kind"] = same ? "same" : !hasBefore ? "added" : !hasAfter ? "removed" : "changed";
    return { field, before: before[field], after: after[field], kind };
  });
}

/** A value as one readable line. A money object ({ amount, currency }) becomes "৳ 1,450". Everything else is JSON. */
export function describeAuditValue(value: unknown): string {
  if (value === null || value === undefined) return "—";
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  if (typeof value === "object" && "amount" in value && "currency" in value && typeof (value as { amount: unknown }).amount === "number") {
    return `৳ ${new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 }).format((value as { amount: number }).amount / 100)}`;
  }
  return JSON.stringify(value);
}

/** "App\\Modules\\Identity\\Models\\Staff" -> "Staff"; "staff" -> "staff". */
export const shortType = (type: string | null): string => (type ? (type.split("\\").pop() ?? type) : "-");

/** Client-side narrowing of one page by actor / subject text and a date range, for filters the API does not take yet. */
export function filterAuditPage(entries: AuditLogEntry[], filters: { actor?: string; subject?: string; from?: string; to?: string }): AuditLogEntry[] {
  const actor = filters.actor?.trim().toLowerCase();
  const subject = filters.subject?.trim().toLowerCase();
  return entries.filter((e) => {
    if (actor && !`${shortType(e.actor_type)} ${e.actor_id ?? ""}`.toLowerCase().includes(actor)) return false;
    if (subject && !`${shortType(e.subject_type)} ${e.subject_id ?? ""}`.toLowerCase().includes(subject)) return false;
    const day = e.created_at.slice(0, 10);
    if (filters.from && day < filters.from) return false;
    if (filters.to && day > filters.to) return false;
    return true;
  });
}
