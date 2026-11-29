/**
 * Admin inventory: stock levels, receive, adjust, low-stock threshold, movement history.
 * Endpoints: docs/API_CONTRACT.md §5.13. Receive and adjust move stock, so each call carries an
 * Idempotency-Key: the caller creates ONE key per dialog submit and reuses it if it retries.
 */

import type { BulkResult, RawInventoryImport } from "./bulk";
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
  /** The variant's own threshold, or the store-wide `low_stock_default_threshold` setting. */
  effective_low_stock_threshold?: number;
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
  /** `variant_id`, `on_hand`, `reserved`, `available`, `low_stock_threshold`; a leading `-` is descending. */
  sort?: string;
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
        sort: query.sort || undefined,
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

// ---------------------------------------------------------------------------
// Ledger across variants, bulk adjust and CSV import (docs/API_CONTRACT.md §5.43)
// ---------------------------------------------------------------------------

/** A row of `GET /admin/stock-movements`: the variant ledger row plus what identifies the variant. */
export interface GlobalStockMovement extends StockMovement {
  variant_id: number;
  sku: string | null;
  product_name_en: string | null;
  product_name_bn: string | null;
  variant_label_en: string | null;
  variant_label_bn: string | null;
  staff_name: string | null;
}

export const STOCK_MOVEMENT_TYPES: StockMovementType[] = ["opening", "purchase", "reserve", "release", "sale", "return", "damage", "adjustment"];

export interface StockMovementQuery {
  type?: string;
  sku?: string;
  staffId?: string;
  dateFrom?: string;
  dateTo?: string;
  /** `created_at`, `on_hand_delta`, `type`; a leading `-` is descending. */
  sort?: string;
  page?: number;
  perPage?: number;
}

export type InventoryImportMode = "set" | "add";

export interface BulkAdjustItem {
  variant_id: number;
  /** Signed change, never 0. */
  quantity: number;
  reason: string;
}

export const MAX_BULK_ADJUST = 200;

/** Builds the bulk-adjust items from the dialog's rows (variant id plus the typed change). Rows with a bad quantity are listed in `errors` by variant id. */
export function buildBulkAdjustItems(rows: { variantId: number; changeText: string }[], reason: string): { items: BulkAdjustItem[]; errors: Record<number, string>; reasonError?: string } {
  const items: BulkAdjustItem[] = [];
  const errors: Record<number, string> = {};
  const why = reason.trim();
  for (const row of rows) {
    const text = row.changeText.trim();
    if (!/^[+-]?\d+$/.test(text) || Number(text) === 0 || Math.abs(Number(text)) > 1_000_000) {
      errors[row.variantId] = "Enter a whole number other than 0, e.g. 5 or -3.";
      continue;
    }
    items.push({ variant_id: row.variantId, quantity: Number(text), reason: why });
  }
  return { items, errors, ...(why ? {} : { reasonError: "Give a reason." }) };
}

export const inventoryTools = {
  movements: (query: StockMovementQuery = {}): Promise<Paginated<GlobalStockMovement>> =>
    api.paginated<GlobalStockMovement>("/admin/stock-movements", {
      ...staff,
      query: {
        type: query.type || undefined,
        sku: query.sku?.trim() || undefined,
        staff_id: query.staffId || undefined,
        date_from: query.dateFrom || undefined,
        date_to: query.dateTo || undefined,
        sort: query.sort || undefined,
        page: query.page && query.page > 1 ? query.page : undefined,
        per_page: query.perPage ?? 20,
      },
    }),

  /** One Idempotency-Key per dialog submit; the result `id` is the variant id. */
  bulkAdjust: (items: BulkAdjustItem[], idempotencyKey = newIdempotencyKey()) => api.post<BulkResult>("/admin/inventory/bulk-adjust", { items }, { ...staff, idempotencyKey }),

  /** `dryRun` writes nothing. Use a new key for the real run after a dry run. */
  importCsv: (file: File, mode: InventoryImportMode, dryRun: boolean, idempotencyKey = newIdempotencyKey()) => {
    const formData = new FormData();
    formData.set("file", file);
    formData.set("mode", mode);
    formData.set("dry_run", dryRun ? "1" : "0");
    return api.post<RawInventoryImport>("/admin/inventory/import", undefined, { ...staff, formData, idempotencyKey });
  },
};
