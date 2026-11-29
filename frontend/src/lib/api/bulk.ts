/**
 * Bulk actions and imports (docs/API_CONTRACT.md §5.43): the shared wire shapes and the pure helpers that turn them into
 * something the admin screens show. The API tries every item on its own, so a bulk call answers 200 even when some
 * items failed: the screen must read `results`, never just the status.
 */

import { newIdempotencyKey } from "./client";

// ---------------------------------------------------------------------------
// Bulk results
// ---------------------------------------------------------------------------

export interface BulkItemResult {
  id: string | number;
  success: boolean;
  message: string;
  code?: string;
}

export interface BulkResult {
  action: string;
  total: number;
  succeeded: number;
  failed: number;
  results: BulkItemResult[];
}

export interface BulkSummary {
  total: number;
  succeeded: number;
  failed: number;
  /** "all" when every item went through, "none" when nothing did, "partial" otherwise. */
  outcome: "all" | "none" | "partial";
  /** The items that failed, with a readable label for each (order number, SKU...) when the caller knows one. */
  failures: { id: string | number; label: string; message: string; code?: string }[];
  /** The ids that went through. */
  succeededIds: (string | number)[];
}

/**
 * Counts come from `results` (the source of truth), not from the totals, so a missing or inconsistent total never
 * misreports. `labelFor` turns an id into what staff recognise (an order number).
 */
export function summariseBulk(result: BulkResult, labelFor: (id: string | number) => string = (id) => String(id)): BulkSummary {
  const results = Array.isArray(result?.results) ? result.results : [];
  const failures = results.filter((r) => !r.success).map((r) => ({ id: r.id, label: labelFor(r.id), message: r.message, ...(r.code ? { code: r.code } : {}) }));
  const succeededIds = results.filter((r) => r.success).map((r) => r.id);
  const total = results.length;
  const failed = failures.length;
  const succeeded = total - failed;
  return { total, succeeded, failed, outcome: failed === 0 ? "all" : succeeded === 0 ? "none" : "partial", failures, succeededIds };
}

/** One-line headline for a toast or the dialog title. */
export function bulkHeadline(summary: BulkSummary, language: "en" | "bn" = "en"): string {
  const { succeeded, failed, total } = summary;
  if (language === "bn") {
    if (summary.outcome === "all") return `${total}টি সম্পন্ন হয়েছে`;
    if (summary.outcome === "none") return `${total}টির কোনোটিই সম্পন্ন হয়নি`;
    return `${succeeded}টি সম্পন্ন, ${failed}টি ব্যর্থ`;
  }
  if (summary.outcome === "all") return `${total} done`;
  if (summary.outcome === "none") return `None of the ${total} went through`;
  return `${succeeded} done, ${failed} failed`;
}

// ---------------------------------------------------------------------------
// Imports (inventory and products): one report shape for the dialog
// ---------------------------------------------------------------------------

export interface ImportRowReport {
  row: number;
  /** SKU of the row. */
  key: string;
  /** What the row will do or did: a plain sentence for the table. */
  detail: string;
  status: "ok" | "unchanged" | "applied" | "error";
  message: string;
}

export interface ImportReport {
  dryRun: boolean;
  total: number;
  /** Rows that are fine (ok, unchanged or applied). */
  validRows: number;
  /** Rows with an error. */
  errorRows: number;
  /** Rows that were written (a real run only). */
  applied: number;
  rows: ImportRowReport[];
  /** Rows that a real run would change (dry run) or changed. */
  changing: number;
}

interface RawInventoryRow {
  row: number;
  sku: string;
  quantity?: number | null;
  current?: number | null;
  new?: number | null;
  status: ImportRowReport["status"];
  message?: string | null;
}

export interface RawInventoryImport {
  dry_run: boolean;
  mode?: string;
  total: number;
  valid: number;
  unchanged: number;
  invalid: number;
  applied: number;
  rows: RawInventoryRow[];
}

export interface RawProductImport {
  dry_run: boolean;
  total: number;
  valid: number;
  invalid: number;
  to_create: number;
  to_update: number;
  applied: number;
  rows: { row: number; sku: string; action?: "create" | "update"; status: ImportRowReport["status"]; message?: string | null }[];
}

export function inventoryImportReport(raw: RawInventoryImport): ImportReport {
  const rows: ImportRowReport[] = (raw.rows ?? []).map((r) => ({
    row: r.row,
    key: r.sku,
    detail: r.status === "error" || r.current == null || r.new == null ? "" : `${r.current} → ${r.new}`,
    status: r.status,
    message: r.message ?? "",
  }));
  return {
    dryRun: Boolean(raw.dry_run),
    total: raw.total,
    validRows: raw.valid + raw.unchanged,
    errorRows: raw.invalid,
    applied: raw.applied,
    rows,
    changing: raw.valid,
  };
}

export function productImportReport(raw: RawProductImport): ImportReport {
  const rows: ImportRowReport[] = (raw.rows ?? []).map((r) => ({
    row: r.row,
    key: r.sku,
    detail: r.action === "create" ? "Create" : r.action === "update" ? "Update" : "",
    status: r.status,
    message: r.message ?? "",
  }));
  return { dryRun: Boolean(raw.dry_run), total: raw.total, validRows: raw.valid, errorRows: raw.invalid, applied: raw.applied, rows, changing: raw.to_create + raw.to_update };
}

/** The confirm button of an import dialog is live only after a dry run with something to apply and no rows in error. */
export function canConfirmImport(report: ImportReport | null): boolean {
  return Boolean(report && report.dryRun && report.errorRows === 0 && report.changing > 0);
}

// ---------------------------------------------------------------------------
// CSV helpers
// ---------------------------------------------------------------------------

/** One CSV cell, quoted when it holds a comma, quote or line break. Cells that start with = + - @ get a leading apostrophe (spreadsheet formulas). */
export function csvCell(value: string | number | null | undefined): string {
  let text = value === null || value === undefined ? "" : String(value);
  if (/^[=+@]/.test(text) || (/^-/.test(text) && !/^-\d+(\.\d+)?$/.test(text))) text = `'${text}`;
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

/** Rows to a CSV text with a BOM, so Excel reads Bangla. */
export function toCsv(header: string[], rows: (string | number | null | undefined)[][]): string {
  return `﻿${[header, ...rows].map((r) => r.map(csvCell).join(",")).join("\r\n")}\r\n`;
}

export function csvBlob(text: string): Blob {
  return new Blob([text], { type: "text/csv;charset=utf-8" });
}

/** The header the product importer expects (same as the export), with two example rows. */
export const PRODUCT_IMPORT_HEADER = ["sku", "slug", "name_en", "name_bn", "category_slug", "brand_slug", "regular_price", "selling_price", "purchase_cost", "status"];

export function productImportTemplate(): string {
  return toCsv(PRODUCT_IMPORT_HEADER, [
    ["TSHIRT-RED-M", "red-cotton-tshirt", "Red cotton T-shirt", "লাল কটন টি-শার্ট", "men-clothing", "", "1200.00", "950.00", "600.00", "draft"],
    ["TSHIRT-RED-L", "", "", "", "", "", "1200.00", "950.00", "", ""],
  ]);
}

export const INVENTORY_IMPORT_HEADER = ["sku", "quantity"];

export function inventoryImportTemplate(): string {
  return toCsv(INVENTORY_IMPORT_HEADER, [["TSHIRT-RED-M", 25], ["TSHIRT-RED-L", 10]]);
}

/** A fresh key per call: a real run after a dry run must not replay the dry run's answer. */
export const freshKey = (): string => newIdempotencyKey();

// ---------------------------------------------------------------------------
// Printing many orders at once
// ---------------------------------------------------------------------------

export type PrintDoc = "invoice" | "packing";
export type PrintSizeChoice = "a4" | "label";

/** The most orders one print page loads (the same as a bulk call). */
export const MAX_PRINT_ORDERS = 100;

/** /admin/orders/print?ids=a,b,c&doc=packing&size=label. Duplicates and blanks are dropped; more than the limit are cut off. */
export function printOrdersUrl(ids: string[], doc: PrintDoc, size: PrintSizeChoice = "a4"): string {
  const unique = [...new Set(ids.filter(Boolean))].slice(0, MAX_PRINT_ORDERS);
  return `/admin/orders/print?ids=${unique.map(encodeURIComponent).join(",")}&doc=${doc}&size=${doc === "packing" ? size : "a4"}`;
}

/** Reads the `ids` of a print URL back: unique, trimmed, at most MAX_PRINT_ORDERS. */
export function parsePrintIds(value: string | null | undefined): string[] {
  return [...new Set((value ?? "").split(",").map((s) => s.trim()).filter(Boolean))].slice(0, MAX_PRINT_ORDERS);
}
