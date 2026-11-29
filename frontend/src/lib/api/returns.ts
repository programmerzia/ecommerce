/**
 * Returns and refunds: customer, guest and admin. Endpoints: docs/API_CONTRACT.md §5.26 (returns) and §5.27 (refunds).
 *
 * The server computes every amount (`refund_total`, per-item `refund_amount`); the screens show them as they arrive.
 * The only logic here is the form: which quantities may be sent, what the payload looks like, and the receive check.
 * Money-moving POSTs (create, receive, refund) take an Idempotency-Key that the caller creates once per form open.
 */

import type { Language } from "@/types";
import { api, ApiError, newIdempotencyKey, type Paginated } from "./client";
import type { Money } from "./money";
import type { OrderLine } from "./orders";

// ---------------------------------------------------------------------------
// Wire types
// ---------------------------------------------------------------------------

export type ReturnStatus = "requested" | "approved" | "pickup_arranged" | "received" | "refunded" | "rejected" | "cancelled";
export const RETURN_STATUSES: ReturnStatus[] = ["requested", "approved", "pickup_arranged", "received", "refunded", "rejected", "cancelled"];

export type RefundPreferenceMethod = "bkash" | "nagad" | "bank";
export type RefundMethod = "bkash" | "nagad" | "bank" | "cash" | "original";

export interface ReturnReason {
  code: string;
  label_en: string;
  label_bn: string;
}

export interface ReturnItem {
  id: number;
  order_item_id: number;
  sku: string;
  name_en: string;
  name_bn: string;
  variant_label_en: string | null;
  variant_label_bn: string | null;
  quantity: number;
  reason_code: string;
  reason_en: string;
  reason_bn: string;
  note: string | null;
  received_quantity: number;
  resellable_quantity: number;
  damaged_quantity: number;
  refund_amount: Money;
}

export interface ReturnImage {
  path: string;
  url: string;
  thumbnail_url: string | null;
}

export interface RefundPreference {
  method: RefundPreferenceMethod | null;
  account_number: string | null;
  account_name: string | null;
  bank_name: string | null;
}

export interface RefundView {
  id: string;
  payment_id: string;
  amount: Money;
  method: RefundMethod;
  status: "pending" | "completed" | "failed";
  reference: string | null;
  note: string | null;
  staff_id: number | null;
  completed_at: string | null;
  created_at: string;
}

export interface ReturnRequest {
  id: string;
  return_number: string;
  status: ReturnStatus;
  order: { id: string; order_number: string };
  items: ReturnItem[];
  images: ReturnImage[];
  refund_preference: RefundPreference | null;
  items_refund_total: Money;
  delivery_refund: Money;
  refund_total: Money;
  review_note: string | null;
  created_at: string;
  reviewed_at: string | null;
  received_at: string | null;
  refunded_at: string | null;
  cancelled_at: string | null;
}

export interface AdminReturn extends ReturnRequest {
  customer_id: number | null;
  customer_phone: string;
  reviewed_by: number | null;
  reviewed_by_name: string | null;
  received_by: number | null;
  received_by_name: string | null;
  refunds: RefundView[];
  next_statuses: string[];
}

export interface AdminReturnRow {
  id: string;
  return_number: string;
  status: ReturnStatus;
  order: { id: string; order_number: string };
  customer_id: number | null;
  customer_phone: string;
  item_count: number;
  refund_total: Money;
  refund_method: string | null;
  created_at: string;
  received_at: string | null;
  refunded_at: string | null;
}

export interface AdminRefundRow extends RefundView {
  staff_name: string | null;
  order: { id: string; order_number: string; customer_name: string; customer_phone: string };
  return_id: string | null;
}

// ---------------------------------------------------------------------------
// Request bodies
// ---------------------------------------------------------------------------

export interface ReturnPayloadItem {
  order_item_id: number;
  quantity: number;
  reason_code: string;
  note?: string;
}

export interface CreateReturnPayload {
  items: ReturnPayloadItem[];
  images?: string[];
  refund_method: RefundPreferenceMethod;
  refund_account_number: string;
  refund_account_name?: string | null;
  refund_bank_name?: string | null;
}

export interface GuestReturnPayload extends CreateReturnPayload {
  order_number: string;
  phone: string;
}

export interface ReceiveItemInput {
  id: number;
  resellable_quantity: number;
  damaged_quantity: number;
}

export interface AdminReturnQuery {
  status?: string;
  q?: string;
  dateFrom?: string;
  dateTo?: string;
  sort?: string;
  page?: number;
  perPage?: number;
}

export interface AdminRefundQuery {
  status?: string;
  method?: string;
  q?: string;
  dateFrom?: string;
  dateTo?: string;
  page?: number;
  perPage?: number;
}

export interface RefundBody {
  method: RefundMethod;
  reference?: string;
  amount?: number;
  note?: string;
}

// ---------------------------------------------------------------------------
// Wrappers
// ---------------------------------------------------------------------------

const customer = { auth: "customer" as const };
const staff = { auth: "staff" as const };

const enc = encodeURIComponent;
const clean = <T extends Record<string, string | number | undefined>>(q: T) => Object.fromEntries(Object.entries(q).filter(([, v]) => v !== undefined && v !== ""));

export const returnsApi = {
  reasons: (signal?: AbortSignal) => api.get<ReturnReason[]>("/returns/reasons", { signal }),

  /** One Idempotency-Key per form open; reuse it when the same submit is retried. */
  create: (orderId: string, payload: CreateReturnPayload, idempotencyKey = newIdempotencyKey()) =>
    api.post<ReturnRequest>(`/orders/${enc(orderId)}/returns`, payload, { ...customer, idempotencyKey }),

  createAsGuest: (payload: GuestReturnPayload, idempotencyKey = newIdempotencyKey()) =>
    api.post<ReturnRequest>("/orders/returns", payload, { idempotencyKey }),

  list: (page = 1, perPage = 10, signal?: AbortSignal): Promise<Paginated<ReturnRequest>> =>
    api.paginated<ReturnRequest>("/returns", { ...customer, query: { page, per_page: perPage }, signal }),

  get: (id: string, signal?: AbortSignal) => api.get<ReturnRequest>(`/returns/${enc(id)}`, { ...customer, signal }),
};

export const adminReturns = {
  list: (query: AdminReturnQuery = {}, signal?: AbortSignal): Promise<Paginated<AdminReturnRow>> =>
    api.paginated<AdminReturnRow>("/admin/returns", {
      ...staff,
      query: clean({ status: query.status, q: query.q?.trim(), date_from: query.dateFrom, date_to: query.dateTo, sort: query.sort, page: query.page, per_page: query.perPage }),
      signal,
    }),

  get: (id: string, signal?: AbortSignal) => api.get<AdminReturn>(`/admin/returns/${enc(id)}`, { ...staff, signal }),

  approve: (id: string, note?: string) => api.post<AdminReturn>(`/admin/returns/${enc(id)}/approve`, note?.trim() ? { note: note.trim() } : {}, staff),

  reject: (id: string, reason: string) => api.post<AdminReturn>(`/admin/returns/${enc(id)}/reject`, { reason: reason.trim() }, staff),

  cancel: (id: string, note?: string) => api.post<AdminReturn>(`/admin/returns/${enc(id)}/cancel`, note?.trim() ? { note: note.trim() } : {}, staff),

  receive: (id: string, items: ReceiveItemInput[], note: string | undefined, idempotencyKey = newIdempotencyKey()) =>
    api.post<AdminReturn>(`/admin/returns/${enc(id)}/receive`, { items, ...(note?.trim() ? { note: note.trim() } : {}) }, { ...staff, idempotencyKey }),

  refund: (id: string, body: RefundBody, idempotencyKey = newIdempotencyKey()) =>
    api.post<AdminReturn>(`/admin/returns/${enc(id)}/refund`, body, { ...staff, idempotencyKey }),
};

export const adminRefunds = {
  list: (query: AdminRefundQuery = {}, signal?: AbortSignal): Promise<Paginated<AdminRefundRow>> =>
    api.paginated<AdminRefundRow>("/admin/refunds", {
      ...staff,
      query: clean({ status: query.status, method: query.method, q: query.q?.trim(), date_from: query.dateFrom, date_to: query.dateTo, page: query.page, per_page: query.perPage }),
      signal,
    }),

  /** A direct payment refund. `amount` is in poisha. */
  create: (paymentId: string, body: RefundBody & { amount: number }, idempotencyKey = newIdempotencyKey()) =>
    api.post<RefundView>(`/admin/payments/${enc(paymentId)}/refunds`, body, { ...staff, idempotencyKey }),
};

// ---------------------------------------------------------------------------
// Return form: pure logic
// ---------------------------------------------------------------------------

export interface ReturnFormLine {
  /** How many units to return, as typed. */
  quantity: string;
  reason: string;
  note: string;
}

export interface ReturnFormState {
  lines: Record<number, ReturnFormLine>;
  method: RefundPreferenceMethod;
  accountNumber: string;
  accountName: string;
  bankName: string;
  /** Upload paths from `POST /uploads` (purpose `return`). */
  images: string[];
}

export function emptyReturnForm(): ReturnFormState {
  return { lines: {}, method: "bkash", accountNumber: "", accountName: "", bankName: "", images: [] };
}

/** Units of an order line that may be returned now (never negative, 0 when the field is missing). */
export function returnableOf(line: Pick<OrderLine, "returnable_quantity">): number {
  const n = line.returnable_quantity;
  return typeof n === "number" && n > 0 ? Math.floor(n) : 0;
}

/** True while the window is open: a deadline in the future and some line still has returnable units. */
export function canRequestReturn(order: { return_eligible_until: string | null | undefined; items: Pick<OrderLine, "returnable_quantity">[] }, now: Date = new Date()): boolean {
  if (!order.return_eligible_until) return false;
  const until = new Date(order.return_eligible_until).getTime();
  if (!Number.isFinite(until) || until <= now.getTime()) return false;
  return order.items.some((i) => returnableOf(i) > 0);
}

/** A typed quantity clamped to 0..cap. Anything that is not a whole number counts as 0. */
export function clampQuantity(raw: string | number, cap: number): number {
  const n = typeof raw === "number" ? raw : Number(String(raw).trim());
  if (!Number.isFinite(n) || n <= 0) return 0;
  return Math.min(Math.floor(n), Math.max(0, Math.floor(cap)));
}

export type ReturnFormErrors = Partial<Record<"items" | "reason" | "account_number" | "account_name" | "bank_name", string>>;

const MOBILE = /^(?:\+?88)?01[3-9]\d{8}$/;

/** What is wrong with the form, in English keys the screen maps to text. Empty object = ready to send. */
export function validateReturnForm(form: ReturnFormState, items: Pick<OrderLine, "id" | "returnable_quantity">[]): ReturnFormErrors {
  const errors: ReturnFormErrors = {};
  const chosen = items.map((i) => ({ item: i, qty: clampQuantity(form.lines[i.id]?.quantity ?? "0", returnableOf(i)) })).filter((c) => c.qty > 0);
  if (chosen.length === 0) errors.items = "Choose at least one item to return.";
  if (chosen.some((c) => !form.lines[c.item.id]?.reason)) errors.reason = "Pick a reason for every item.";
  if (form.method === "bank") {
    if (!form.accountNumber.trim()) errors.account_number = "Enter the bank account number.";
    if (!form.accountName.trim()) errors.account_name = "Enter the account holder name.";
    if (!form.bankName.trim()) errors.bank_name = "Enter the bank name.";
  } else if (!MOBILE.test(form.accountNumber.replace(/[\s-]/g, ""))) {
    errors.account_number = "Enter a valid Bangladeshi mobile number.";
  }
  return errors;
}

/**
 * The request body for the form. Quantities are clamped to `returnable_quantity` (the server checks again) and lines with 0 are
 * dropped. Photos are left out when `allowImages` is false (guests cannot upload).
 */
export function returnFormToPayload(form: ReturnFormState, items: Pick<OrderLine, "id" | "returnable_quantity">[], allowImages = true): CreateReturnPayload {
  const lines: ReturnPayloadItem[] = [];
  for (const item of items) {
    const line = form.lines[item.id];
    if (!line) continue;
    const quantity = clampQuantity(line.quantity, returnableOf(item));
    if (quantity <= 0) continue;
    const note = line.note.trim();
    lines.push({ order_item_id: item.id, quantity, reason_code: line.reason, ...(note ? { note } : {}) });
  }
  const bank = form.method === "bank";
  return {
    items: lines,
    ...(allowImages && form.images.length ? { images: form.images.slice(0, MAX_RETURN_IMAGES) } : {}),
    refund_method: form.method,
    refund_account_number: bank ? form.accountNumber.trim() : form.accountNumber.replace(/[\s-]/g, ""),
    refund_account_name: bank ? form.accountName.trim() : null,
    refund_bank_name: bank ? form.bankName.trim() : null,
  };
}

export const MAX_RETURN_IMAGES = 5;

// ---------------------------------------------------------------------------
// Receive form: pure logic
// ---------------------------------------------------------------------------

/** Units still to receive per return item = the requested quantity (the API caps resellable + damaged at it). */
export function receiveProblems(items: { id: number; quantity: number }[], input: ReceiveItemInput[]): { itemId: number | null; message: string }[] {
  const problems: { itemId: number | null; message: string }[] = [];
  let total = 0;
  for (const row of input) {
    const item = items.find((i) => i.id === row.id);
    if (!item) continue;
    const ok = Number.isInteger(row.resellable_quantity) && Number.isInteger(row.damaged_quantity) && row.resellable_quantity >= 0 && row.damaged_quantity >= 0;
    if (!ok) {
      problems.push({ itemId: row.id, message: "Use whole numbers, 0 or more." });
      continue;
    }
    if (row.resellable_quantity + row.damaged_quantity > item.quantity) {
      problems.push({ itemId: row.id, message: `Resellable plus damaged cannot exceed ${item.quantity}.` });
    }
    total += row.resellable_quantity + row.damaged_quantity;
  }
  if (total <= 0 && problems.length === 0) problems.push({ itemId: null, message: "Receive at least one unit." });
  return problems;
}

/** Parses a typed count; invalid text becomes NaN-free 0. */
export const wholeNumber = (raw: string): number => {
  const n = Number(raw.trim());
  return Number.isInteger(n) && n >= 0 ? n : 0;
};

/** Receive rows from typed text, ready for the API (an item left at 0/0 is sent as 0 and counts as not received). */
export function receiveInputFrom(fields: Record<number, { resellable: string; damaged: string }>, items: { id: number }[]): ReceiveItemInput[] {
  return items.map((i) => ({ id: i.id, resellable_quantity: wholeNumber(fields[i.id]?.resellable ?? "0"), damaged_quantity: wholeNumber(fields[i.id]?.damaged ?? "0") }));
}

// ---------------------------------------------------------------------------
// Statuses, labels, errors
// ---------------------------------------------------------------------------

const STATUS_LABEL: Record<string, { en: string; bn: string }> = {
  requested: { en: "Requested", bn: "অনুরোধ করা হয়েছে" },
  approved: { en: "Approved", bn: "অনুমোদিত" },
  pickup_arranged: { en: "Pickup arranged", bn: "পিকআপ ঠিক হয়েছে" },
  received: { en: "Received", bn: "পণ্য ফেরত পাওয়া গেছে" },
  refunded: { en: "Refunded", bn: "টাকা ফেরত দেওয়া হয়েছে" },
  rejected: { en: "Rejected", bn: "প্রত্যাখ্যাত" },
  cancelled: { en: "Cancelled", bn: "বাতিল" },
};

export function returnStatusLabel(status: string, language: Language): string {
  const known = STATUS_LABEL[status];
  if (known) return known[language];
  const text = status.replace(/_/g, " ");
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** The happy-path steps of a return, and which are done. Rejected and cancelled are shown separately by the screen. */
export const RETURN_STEPS: ReturnStatus[] = ["requested", "approved", "received", "refunded"];

export function returnStepIndex(status: ReturnStatus): number {
  if (status === "pickup_arranged") return 1;
  const i = RETURN_STEPS.indexOf(status);
  return i < 0 ? -1 : i;
}

export const returnReasonLabel = (reason: { reason_en: string; reason_bn: string }, language: Language): string => (language === "bn" ? reason.reason_bn : reason.reason_en) || reason.reason_en;
export const returnItemName = (item: { name_en: string; name_bn: string }, language: Language): string => (language === "bn" ? item.name_bn : item.name_en) || item.name_en;

export type ReturnFailure =
  | { kind: "window_closed" }
  | { kind: "quantity_exceeded"; lines: { order_item_id: number; requested: number; returnable: number }[] }
  | { kind: "not_delivered" }
  | { kind: "refund_exceeds_payment"; refundable: Money | null }
  | { kind: "refund_exceeds_return"; refundTotal: Money | null }
  | { kind: "refund_method_unavailable" }
  | { kind: "payment_not_collected" }
  | { kind: "not_found" }
  | { kind: "forbidden" }
  | { kind: "invalid_transition" }
  | { kind: "rate_limited" }
  | { kind: "network" }
  | { kind: "validation"; fields: Record<string, string> }
  | { kind: "other"; message: string };

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const asMoney = (v: unknown): Money | null => (isRecord(v) && typeof v.amount === "number" ? { amount: v.amount, currency: String(v.currency ?? "BDT") } as Money : null);

/** Turns a failed returns/refunds call into a state the screen can word. Branches on `code`, never on the message. */
export function classifyReturnError(error: unknown): ReturnFailure {
  if (!(error instanceof ApiError)) return { kind: "other", message: error instanceof Error ? error.message : "Unexpected error" };
  const e = error.errors;
  switch (error.code) {
    case "NETWORK_ERROR":
      return { kind: "network" };
    case "RETURN_WINDOW_CLOSED":
      return { kind: "window_closed" };
    case "RETURN_QUANTITY_EXCEEDED": {
      const raw = isRecord(e) && Array.isArray(e.items) ? e.items : [];
      return { kind: "quantity_exceeded", lines: raw.filter(isRecord).map((l) => ({ order_item_id: Number(l.order_item_id), requested: Number(l.requested), returnable: Number(l.returnable) })) };
    }
    case "ORDER_NOT_DELIVERED":
      return { kind: "not_delivered" };
    case "REFUND_EXCEEDS_PAYMENT":
      return { kind: "refund_exceeds_payment", refundable: isRecord(e) ? asMoney(e.refundable) : null };
    case "REFUND_EXCEEDS_RETURN":
      return { kind: "refund_exceeds_return", refundTotal: isRecord(e) ? asMoney(e.refund_total) : null };
    case "REFUND_METHOD_UNAVAILABLE":
      return { kind: "refund_method_unavailable" };
    case "PAYMENT_NOT_COLLECTED":
      return { kind: "payment_not_collected" };
    case "INVALID_STATUS_TRANSITION":
      return { kind: "invalid_transition" };
    case "FORBIDDEN":
      return { kind: "forbidden" };
    case "NOT_FOUND":
      return { kind: "not_found" };
    case "RATE_LIMITED":
      return { kind: "rate_limited" };
    case "VALIDATION_FAILED": {
      const fields: Record<string, string> = {};
      for (const [key, value] of Object.entries(e ?? {})) if (Array.isArray(value) && value.length) fields[key] = String(value[0]);
      return { kind: "validation", fields };
    }
    default:
      if (error.status === 404) return { kind: "not_found" };
      if (error.status === 429) return { kind: "rate_limited" };
      return { kind: "other", message: error.message };
  }
}

/** One sentence per failure. `money` formats an amount in the reader's language. */
export function returnFailureText(failure: ReturnFailure, language: Language, money: (m: Money) => string = (m) => String(m.amount / 100)): string {
  const bn = language === "bn";
  switch (failure.kind) {
    case "window_closed":
      return bn ? "রিটার্নের সময় শেষ হয়ে গেছে। এই অর্ডারের জন্য আর রিটার্ন নেওয়া যাবে না।" : "The return window for this order has closed, so a return can no longer be requested.";
    case "quantity_exceeded": {
      const first = failure.lines[0];
      return first
        ? bn
          ? `আপনি ${first.requested}টি ফেরত দিতে চেয়েছেন, কিন্তু সর্বোচ্চ ${first.returnable}টি ফেরত দেওয়া যায়। সংখ্যা কমিয়ে আবার চেষ্টা করুন।`
          : `You asked to return ${first.requested}, but only ${first.returnable} can still be returned. Lower the quantity and try again.`
        : bn ? "ফেরতযোগ্য সংখ্যার চেয়ে বেশি দেওয়া হয়েছে।" : "A quantity is higher than what can still be returned.";
    }
    case "not_delivered":
      return bn ? "অর্ডারটি এখনো ডেলিভারি হয়নি, তাই রিটার্ন করা যাবে না।" : "This order has not been delivered yet, so it cannot be returned.";
    case "refund_exceeds_payment":
      return failure.refundable
        ? bn ? `এই পেমেন্ট থেকে সর্বোচ্চ ${money(failure.refundable)} ফেরত দেওয়া যায়।` : `At most ${money(failure.refundable)} can still be refunded on this payment.`
        : bn ? "রিফান্ডের পরিমাণ পেমেন্টের চেয়ে বেশি।" : "The refund is more than what was paid.";
    case "refund_exceeds_return":
      return failure.refundTotal
        ? bn ? `এই রিটার্নের রিফান্ড সর্বোচ্চ ${money(failure.refundTotal)}।` : `This return can be refunded up to ${money(failure.refundTotal)}.`
        : bn ? "রিফান্ডের পরিমাণ রিটার্নের মূল্যের চেয়ে বেশি।" : "The refund is more than the return is worth.";
    case "refund_method_unavailable":
      return bn ? "এই পেমেন্টে অনলাইন রিফান্ড সম্ভব নয়। bKash, Nagad, ব্যাংক বা নগদে হাতে দিয়ে রেকর্ড করুন।" : "Online refund is not available for this payment (cash on delivery). Record a bKash, Nagad, bank or cash refund instead.";
    case "payment_not_collected":
      return bn ? "এই অর্ডারের টাকা এখনো সংগ্রহ হয়নি, তাই রিফান্ড করার কিছু নেই।" : "No money has been collected on this order yet, so there is nothing to refund.";
    case "not_found":
      return bn ? "অর্ডার বা রিটার্ন খুঁজে পাওয়া যায়নি। তথ্য আবার দেখুন।" : "No matching order or return was found. Check the details.";
    case "forbidden":
      return bn ? "এই কাজের অনুমতি আপনার নেই।" : "You do not have permission to do this.";
    case "invalid_transition":
      return bn ? "রিটার্নের অবস্থা ইতিমধ্যে বদলে গেছে। নতুন অবস্থা দেখানো হয়েছে।" : "The return has already changed. The latest state is shown.";
    case "rate_limited":
      return bn ? "অনেকবার চেষ্টা করা হয়েছে। এক মিনিট পরে আবার চেষ্টা করুন।" : "Too many attempts. Please wait a minute and try again.";
    case "network":
      return bn ? "সার্ভারে সংযোগ করা যাচ্ছে না। আবার চেষ্টা করুন। অনুরোধ দুইবার যাবে না।" : "Could not reach the store. Try again; the request will not be sent twice.";
    case "validation":
      return Object.values(failure.fields)[0] ?? (bn ? "তথ্যগুলো ঠিক করে আবার চেষ্টা করুন।" : "Please check the details and try again.");
    case "other":
      return failure.message;
  }
}

// ---------------------------------------------------------------------------
// Refund form: pure logic
// ---------------------------------------------------------------------------

export const MANUAL_REFUND_METHODS: RefundMethod[] = ["bkash", "nagad", "bank", "cash"];

/** Methods that need a transaction reference (the API refuses a manual bKash / Nagad / bank refund without one). */
export const refundNeedsReference = (method: RefundMethod): boolean => method === "bkash" || method === "nagad" || method === "bank";

export const refundMethodLabel = (method: string, language: Language): string => {
  switch (method) {
    case "bkash": return "bKash";
    case "nagad": return "Nagad";
    case "bank": return language === "bn" ? "ব্যাংক ট্রান্সফার" : "Bank transfer";
    case "cash": return language === "bn" ? "নগদ" : "Cash";
    case "original": return language === "bn" ? "মূল পেমেন্ট মাধ্যম" : "Original payment method";
    default: return method;
  }
};

/** Why the refund form cannot be sent, or null. `amountPoisha` is null when the typed amount is not a valid taka figure. */
export function refundFormProblem(input: { method: RefundMethod; reference: string; amountPoisha: number | null; maxPoisha: number | null }): string | null {
  if (input.amountPoisha === null || input.amountPoisha <= 0) return "Enter an amount above zero.";
  if (input.maxPoisha !== null && input.amountPoisha > input.maxPoisha) return "The amount is more than can be refunded.";
  if (refundNeedsReference(input.method) && !input.reference.trim()) return "Enter the transaction reference.";
  return null;
}

/** The request body for a refund: the reference only when given, the amount in poisha. */
export function refundBody(input: { method: RefundMethod; reference: string; amountPoisha: number; note: string }): RefundBody & { amount: number } {
  const reference = input.reference.trim();
  const note = input.note.trim();
  return { method: input.method, amount: input.amountPoisha, ...(reference ? { reference } : {}), ...(note ? { note } : {}) };
}

/** How much of a payment can still be refunded, from the refunds the order already lists (completed and pending count). */
export function refundedSoFar(refunds: Pick<RefundView, "amount" | "status">[]): number {
  return refunds.filter((r) => r.status !== "failed").reduce((sum, r) => sum + r.amount.amount, 0);
}
