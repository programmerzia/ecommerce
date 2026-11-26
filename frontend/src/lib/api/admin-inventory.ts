/**
 * Admin inventory: stock levels, receive, adjust, low-stock threshold, movement history.
 * Endpoints: docs/API_CONTRACT.md §5.13. Receive and adjust move stock, so each call carries an
 * Idempotency-Key: the caller creates ONE key per dialog submit and reuses it if it retries.
 */

import { api, newIdempotencyKey, type Paginated } from "./client";

export interface AdminInventoryRow {
  variant_id: number;
  sku: string | null;
  product_id: number | null;
  product_name_en: string | null;
  product_name_bn: string | null;
  variant_label_en: string | null;
  variant_label_bn: string | null;
  thumbnail_url: string | null;
  on_hand: number;
  reserved: number;
  available: number;
  low_stock_threshold: number | null;
  is_low_stock: boolean;
  is_out_of_stock: boolean;
}

export interface StockLevel {
  variant_id: number;
  on_hand: number;
  reserved: number;
  available: number;
}

export type StockMovementType = "opening" | "purchase" | "reserve" | "release" | "sale" | "return" | "damage" | "adjustment";

export interface StockMovement {
  id: number;
  type: StockMovementType;
  on_hand_delta: number;
  reserved_delta: number;
  on_hand_after: number;
  reserved_after: number;
  reference_type: string | null;
  reference_id: string | null;
  staff_id: number | null;
  note: string | null;
  created_at: string;
}

export interface InventoryQuery {
  q?: string;
  lowStock?: boolean;
  outOfStock?: boolean;
  page?: number;
  perPage?: number;
}

export type ReceiveReason = "purchase" | "opening";

const staff = { auth: "staff" as const };

/** Signed delta for the adjust endpoint from the dialog's two inputs; null when the quantity is not a whole number >= 1. */
export function adjustDelta(direction: "add" | "remove", quantityText: string): number | null {
  if (!/^\d+$/.test(quantityText.trim())) return null;
  const quantity = Number(quantityText);
  if (quantity < 1 || quantity > 1_000_000) return null;
  return direction === "add" ? quantity : -quantity;
}

export const adminInventory = {
  list: (query: InventoryQuery = {}): Promise<Paginated<AdminInventoryRow>> =>
    api.paginated<AdminInventoryRow>("/admin/inventory", {
      ...staff,
      query: {
        q: query.q?.trim() || undefined,
        low_stock: query.lowStock ? 1 : undefined,
        out_of_stock: query.outOfStock ? 1 : undefined,
        page: query.page,
        per_page: query.perPage ?? 20,
      },
    }),

  receive: (variantId: number, input: { quantity: number; reason: ReceiveReason; note?: string }, idempotencyKey = newIdempotencyKey()) =>
    api.post<StockLevel>(`/admin/inventory/${variantId}/restock`, { quantity: input.quantity, reason: input.reason, ...(input.note ? { note: input.note } : {}) }, { ...staff, idempotencyKey }),

  adjust: (variantId: number, input: { delta: number; reason: string }, idempotencyKey = newIdempotencyKey()) =>
    api.post<StockLevel>(`/admin/inventory/${variantId}/adjust`, input, { ...staff, idempotencyKey }),

  /** `null` clears the variant's own threshold. */
  setThreshold: (variantId: number, threshold: number | null) =>
    api.patch<{ variant_id: number; low_stock_threshold: number | null }>(`/admin/inventory/${variantId}`, { low_stock_threshold: threshold }, staff),

  movements: (variantId: number, page = 1, perPage = 20): Promise<Paginated<StockMovement>> =>
    api.paginated<StockMovement>(`/admin/inventory/${variantId}/movements`, { ...staff, query: { page, per_page: perPage } }),
};
