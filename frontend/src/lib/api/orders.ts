/**
 * Orders: customer, guest tracking and admin. Endpoints: docs/API_CONTRACT.md §5.17.
 *
 * The server decides everything shown here. `display_status` is the label computed from the four
 * state machines and `timeline[]` has one entry per change; the pages render them as they arrive.
 * Money is shown with `formatMoney` and never added up. The only client logic below is cosmetic:
 * which stepper stage a label belongs to, its colour and its Bangla text.
 */

import type { Language } from "@/types";
import { api, ApiError, newIdempotencyKey, type Paginated } from "./client";
import type { BulkResult } from "./bulk";
import { parseTakaToPoisha } from "./admin-catalog";
import type { Money } from "./money";
import type { PaymentMethodCode } from "./checkout";
import type { AdminShipment, CustomerShipment } from "./shipments";
import type { OrderRisk } from "./admin-risk";
import type { RefundView } from "./returns";

// ---------------------------------------------------------------------------
// Wire types
// ---------------------------------------------------------------------------

/** The order machine's own status (ADR-012). `display_status` is the customer-facing label. */
export type OrderStatusCode = "pending_payment" | "pending_confirmation" | "confirmed" | "processing" | "completed" | "cancelled";

export type PaymentStatusCode = "pending" | "initiated" | "processing" | "paid" | "failed" | "cancelled" | "partially_refunded" | "refunded";

export interface OrderSummaryItem {
  sku: string;
  name_en: string;
  name_bn: string;
  variant_label_en: string | null;
  variant_label_bn: string | null;
  thumbnail_url: string | null;
  quantity: number;
}

export interface OrderSummary {
  id: string;
  order_number: string;
  status: OrderStatusCode;
  display_status: string;
  payment_method: PaymentMethodCode;
  payment_status: PaymentStatusCode;
  grand_total: Money;
  item_count: number;
  items: OrderSummaryItem[];
  placed_at: string;
  can_cancel: boolean;
}

export interface OrderLine {
  id: number;
  product_id: number;
  variant_id: number;
  sku: string;
  name_en: string;
  name_bn: string;
  variant_label_en: string | null;
  variant_label_bn: string | null;
  image: string | null;
  thumbnail_url: string | null;
  quantity: number;
  unit_price: Money;
  discount_amount: Money;
  tax_amount: Money;
  line_total: Money;
  /** Units that can still be returned now (0 until delivered, or after the window). */
  returnable_quantity: number;
}

interface Place {
  id: number;
  name_en: string;
  name_bn: string;
}

export interface OrderAddress {
  recipient_name: string;
  phone: string;
  division: Place;
  district: Place;
  upazila: Place;
  address_line: string;
  landmark: string | null;
}

export interface OrderPayment {
  id: string;
  method: PaymentMethodCode;
  status: PaymentStatusCode;
  amount: Money;
  redirect_url: string | null;
}

export interface TimelineEntry {
  display_status: string;
  occurred_at: string;
  note: string | null;
}

export interface OrderDetail {
  id: string;
  order_number: string;
  status: OrderStatusCode;
  display_status: string;
  payment_method: PaymentMethodCode;
  payment_status: PaymentStatusCode;
  customer: { name: string; phone: string; email: string | null };
  items: OrderLine[];
  item_count: number;
  address: OrderAddress;
  subtotal: Money;
  discount_total: Money;
  delivery_charge: Money;
  tax_total: Money;
  /** Frozen at placement: true when the prices already contain the VAT. */
  tax_inclusive: boolean;
  vat_rate_bp: number;
  grand_total: Money;
  coupon_code: string | null;
  delivery_zone_code: string;
  note?: string | null;
  payment: OrderPayment | null;
  shipments: CustomerShipment[];
  timeline: TimelineEntry[];
  placed_at: string;
  confirmed_at: string | null;
  cancelled_at: string | null;
  cancel_reason: string | null;
  can_cancel: boolean;
  /** Delivery time + return window (ISO 8601); null while nothing is delivered. */
  return_eligible_until: string | null;
}

export interface AdminOrderRow {
  id: string;
  order_number: string;
  status: OrderStatusCode;
  display_status: string;
  customer_name: string;
  customer_phone: string;
  payment_method: PaymentMethodCode;
  payment_status: PaymentStatusCode;
  delivery_zone_code: string;
  channel: string;
  item_count: number;
  grand_total: Money;
  /** COD order flagged for manual review (ORD-07) and not yet cleared. */
  needs_review: boolean;
  risk_reasons: string[];
  placed_at: string;
}

export interface OrderHistoryRow {
  machine: "order" | "payment" | string;
  from_status: string | null;
  to_status: string;
  actor_type: "customer" | "staff" | "system" | string;
  actor_id: number | null;
  actor_name: string | null;
  note: string | null;
  created_at: string;
}

export interface OrderNote {
  id: number;
  body: string;
  staff_id: number;
  staff_name: string | null;
  created_at: string;
}

/** Admin detail: the customer `Order` with `note` named `customer_note`, plus history and internal notes. */
export type AdminOrderDetail = Omit<OrderDetail, "note" | "shipments"> & {
  shipments: AdminShipment[];
  customer_note: string | null;
  customer_id: number | null;
  needs_review: boolean;
  /** Null for orders that are not cash on delivery. */
  risk: OrderRisk | null;
  history: OrderHistoryRow[];
  notes: OrderNote[];
  refunds: RefundView[];
};

export interface AdminOrderQuery {
  status?: string;
  paymentStatus?: string;
  paymentMethod?: string;
  zone?: string;
  /** Only COD orders flagged for review. */
  needsReview?: boolean;
  districtId?: string;
  /** Courier code, e.g. `manual`. */
  courier?: string;
  /** "1" = has a live shipment, "0" = has none, "" = either. */
  hasShipment?: string;
  couponCode?: string;
  /** Taka text; sent as poisha. */
  minTotal?: string;
  maxTotal?: string;
  /** YYYY-MM-DD */
  dateFrom?: string;
  dateTo?: string;
  q?: string;
  /** `placed_at`, `order_number`, `grand_total`, `status`, `customer_name`; a leading `-` is descending. */
  sort?: string;
  page?: number;
  perPage?: number;
}

// ---------------------------------------------------------------------------
// Wrappers
// ---------------------------------------------------------------------------

const customer = { auth: "customer" as const };
const staff = { auth: "staff" as const };

export const ordersApi = {
  list: (page = 1, perPage = 10, signal?: AbortSignal): Promise<Paginated<OrderSummary>> =>
    api.paginated<OrderSummary>("/orders", { ...customer, query: { page, per_page: perPage }, signal }),

  get: (id: string, signal?: AbortSignal) => api.get<OrderDetail>(`/orders/${encodeURIComponent(id)}`, { ...customer, signal }),

  /** Guest or signed-in: the order number plus the phone it was placed with. No token is sent. */
  track: (orderNumber: string, phone: string, signal?: AbortSignal) =>
    api.post<OrderDetail>("/orders/track", { order_number: normalizeOrderNumber(orderNumber), phone: phone.trim() }, { signal }),

  /** One Idempotency-Key per cancel attempt: the caller creates it and reuses it when it retries. */
  cancel: (id: string, reason: string, idempotencyKey = newIdempotencyKey()) =>
    api.post<OrderDetail>(`/orders/${encodeURIComponent(id)}/cancel`, { reason: reason.trim() }, { ...customer, idempotencyKey }),

  cancelAsGuest: (orderNumber: string, phone: string, reason: string, idempotencyKey = newIdempotencyKey()) =>
    api.post<OrderDetail>("/orders/cancel", { order_number: normalizeOrderNumber(orderNumber), phone: phone.trim(), reason: reason.trim() }, { idempotencyKey }),
};

export const adminOrders = {
  list: (query: AdminOrderQuery = {}, signal?: AbortSignal): Promise<Paginated<AdminOrderRow>> =>
    api.paginated<AdminOrderRow>("/admin/orders", { ...staff, query: adminOrderQueryParams(query), signal }),

  get: (id: string, signal?: AbortSignal) => api.get<AdminOrderDetail>(`/admin/orders/${encodeURIComponent(id)}`, { ...staff, signal }),

  confirm: (id: string, note?: string) => api.post<AdminOrderDetail>(`/admin/orders/${encodeURIComponent(id)}/confirm`, noteBody(note), staff),

  process: (id: string, note?: string) => api.post<AdminOrderDetail>(`/admin/orders/${encodeURIComponent(id)}/process`, noteBody(note), staff),

  /** No Idempotency-Key: cancelling twice is a no-op on the server. */
  cancel: (id: string, reason: string) => api.post<AdminOrderDetail>(`/admin/orders/${encodeURIComponent(id)}/cancel`, { reason: reason.trim() }, staff),

  /** confirm | process need `orders.manage`, cancel needs `orders.cancel` and a reason. Each item is tried on its own. */
  bulk: (ids: string[], action: "confirm" | "process" | "cancel", extra: { note?: string; reason?: string } = {}) =>
    api.post<BulkResult>(
      "/admin/orders/bulk",
      { ids, action, ...(extra.note?.trim() ? { note: extra.note.trim() } : {}), ...(action === "cancel" ? { reason: (extra.reason ?? "").trim() } : {}) },
      staff,
    ),

  addNote: (id: string, body: string) => api.post<AdminOrderDetail>(`/admin/orders/${encodeURIComponent(id)}/notes`, { body: body.trim() }, staff),
};

// ---------------------------------------------------------------------------
// Pure helpers
// ---------------------------------------------------------------------------

function noteBody(note?: string): { note?: string } {
  const trimmed = note?.trim();
  return trimmed ? { note: trimmed } : {};
}

/** "#ord-kpxae2nn " -> "ORD-KPXAE2NN". The server is case-insensitive too; this keeps the field tidy. */
export function normalizeOrderNumber(value: string): string {
  return value.trim().replace(/^#/, "").trim().toUpperCase();
}

/** A taka filter text ("1500", "1500.50") as poisha for `min_total` / `max_total`; anything else is left out. */
export function takaTextToPoishaParam(text: string | undefined): number | undefined {
  const t = text?.trim();
  if (!t) return undefined;
  return parseTakaToPoisha(t) ?? undefined;
}

/** The query string the admin list sends: empty filters are left out, "all" means no filter. */
export function adminOrderQueryParams(query: AdminOrderQuery): Record<string, string | number | undefined> {
  const pick = (v: string | undefined) => (v && v !== "all" ? v : undefined);
  return {
    status: pick(query.status),
    payment_status: pick(query.paymentStatus),
    payment_method: pick(query.paymentMethod),
    zone: pick(query.zone),
    needs_review: query.needsReview ? 1 : undefined,
    district_id: query.districtId || undefined,
    courier: pick(query.courier),
    has_shipment: query.hasShipment === "1" || query.hasShipment === "0" ? query.hasShipment : undefined,
    coupon_code: query.couponCode?.trim().toUpperCase() || undefined,
    min_total: takaTextToPoishaParam(query.minTotal),
    max_total: takaTextToPoishaParam(query.maxTotal),
    date_from: pick(query.dateFrom),
    date_to: pick(query.dateTo),
    q: query.q?.trim() || undefined,
    ...(query.sort ? { sort: query.sort } : {}),
    page: query.page && query.page > 1 ? query.page : undefined,
    per_page: query.perPage ?? 20,
  };
}

/** The stepper's stages (customer view). Stage text lives in the component; the index comes from `display_status`. */
export const ORDER_STAGE_COUNT = 5;

/** Index of the stepper stage a `display_status` belongs to. Unknown labels sit on the first stage. */
export function orderStageIndex(displayStatus: string): number {
  switch (displayStatus) {
    case "Confirmed":
      return 1;
    case "Processing":
    case "Ready to Ship":
      return 2;
    case "Shipped":
    case "Out for Delivery":
      return 3;
    case "Delivered":
    case "Return Requested":
    case "Returned":
    case "Refunded":
      return 4;
    default:
      return 0;
  }
}

export type StatusTone = "success" | "info" | "danger" | "return" | "warning";

export function statusTone(displayStatus: string): StatusTone {
  switch (displayStatus) {
    case "Delivered":
      return "success";
    case "Shipped":
    case "Out for Delivery":
      return "info";
    case "Cancelled":
      return "danger";
    case "Return Requested":
    case "Returned":
    case "Refunded":
      return "return";
    default:
      return "warning";
  }
}

export const STATUS_BADGE_CLASS: Record<StatusTone, string> = {
  success: "bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/50",
  info: "bg-blue-100 dark:bg-blue-950/60 text-blue-800 dark:text-blue-300 border border-blue-200 dark:border-blue-800/50",
  danger: "bg-red-100 dark:bg-red-950/60 text-red-800 dark:text-red-300 border border-red-200 dark:border-red-800/50",
  return: "bg-purple-100 dark:bg-purple-950/60 text-purple-800 dark:text-purple-300 border border-purple-200 dark:border-purple-800/50",
  warning: "bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800/50",
};

const STATUS_BN: Record<string, string> = {
  "Pending Payment": "পেমেন্টের অপেক্ষায়",
  "Pending Confirmation": "নিশ্চিতকরণের অপেক্ষায়",
  Confirmed: "নিশ্চিত হয়েছে",
  Processing: "প্রসেসিং চলছে",
  "Ready to Ship": "পাঠানোর জন্য প্রস্তুত",
  Shipped: "কুরিয়ারে পাঠানো হয়েছে",
  "Out for Delivery": "ডেলিভারির পথে",
  Delivered: "ডেলিভারি সম্পন্ন",
  Cancelled: "বাতিল",
  "Return Requested": "রিটার্নের অনুরোধ",
  Returned: "ফেরত এসেছে",
  Refunded: "রিফান্ড হয়েছে",
};

/** The server's label, or its Bangla text for the 12 known labels. Unknown labels pass through. */
export function statusLabel(displayStatus: string, language: Language): string {
  return language === "bn" ? STATUS_BN[displayStatus] ?? displayStatus : displayStatus;
}

const PAYMENT_STATUS: Record<string, { en: string; bn: string }> = {
  pending: { en: "Pending", bn: "বাকি" },
  initiated: { en: "Initiated", bn: "শুরু হয়েছে" },
  processing: { en: "Processing", bn: "প্রসেসিং" },
  paid: { en: "Paid", bn: "পরিশোধিত" },
  failed: { en: "Failed", bn: "ব্যর্থ" },
  cancelled: { en: "Cancelled", bn: "বাতিল" },
  partially_refunded: { en: "Partially refunded", bn: "আংশিক রিফান্ড" },
  refunded: { en: "Refunded", bn: "রিফান্ড হয়েছে" },
};

export function paymentStatusLabel(status: string, language: Language): string {
  return PAYMENT_STATUS[status]?.[language] ?? status;
}

const PAYMENT_METHOD: Record<string, { en: string; bn: string }> = {
  cod: { en: "Cash on Delivery", bn: "ক্যাশ অন ডেলিভারি" },
  bkash: { en: "bKash", bn: "বিকাশ" },
  nagad: { en: "Nagad", bn: "নগদ" },
  card: { en: "Card", bn: "কার্ড" },
};

export function paymentMethodLabel(method: string, language: Language): string {
  return PAYMENT_METHOD[method]?.[language] ?? method.toUpperCase();
}

export const paymentMethodCodes = ["cod", "bkash", "nagad", "card"] as const;
export const paymentStatusCodes = ["pending", "initiated", "processing", "paid", "failed", "cancelled", "partially_refunded", "refunded"] as const;

/** Item name and variant in the shopper's language, falling back to English when Bangla is missing. */
export function orderItemName(item: { name_en: string; name_bn: string }, language: Language): string {
  return (language === "bn" ? item.name_bn : item.name_en) || item.name_en;
}

export function orderItemVariant(item: { variant_label_en: string | null; variant_label_bn: string | null }, language: Language): string | null {
  return (language === "bn" ? item.variant_label_bn : item.variant_label_en) || item.variant_label_en;
}

export const placeName = (place: { name_en: string; name_bn: string }, language: Language): string => (language === "bn" ? place.name_bn : place.name_en) || place.name_en;

/** "8801822334455" -> "01822334455" for display and for tel: links. */
export function localPhone(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  return digits.startsWith("880") ? `0${digits.slice(3)}` : phone;
}

/** Matches the API's ruling: a guest or customer phone in any of the three accepted spellings. */
export const isPlausiblePhone = (value: string): boolean => /^(?:\+?88)?01[3-9]\d{8}$/.test(value.replace(/[\s-]/g, ""));

/** Statuses the cancel action accepts (API §5.17: before dispatch). */
const CANCELLABLE: OrderStatusCode[] = ["pending_payment", "pending_confirmation", "confirmed", "processing"];

export interface AdminOrderActions {
  confirm: boolean;
  process: boolean;
  cancel: boolean;
  addNote: boolean;
}

/**
 * Which buttons to show for an order. `can` is the staff member's permission check. This only hides what
 * would certainly fail; the API still decides (a stale screen gets INVALID_STATUS_TRANSITION).
 * An unpaid online order (`pending_payment`) cannot be confirmed by hand, so it has no confirm button.
 */
export function adminOrderActionsFor(status: OrderStatusCode, can: (permission: string) => boolean): AdminOrderActions {
  const manage = can("orders.manage");
  return {
    confirm: manage && status === "pending_confirmation",
    process: manage && status === "confirmed",
    cancel: can("orders.cancel") && CANCELLABLE.includes(status),
    addNote: manage,
  };
}

/** The list row with the fields a transition changes taken from the server's answer. */
export function applyOrderUpdate(
  row: AdminOrderRow,
  updated: Pick<AdminOrderDetail, "status" | "display_status" | "payment_status"> & Partial<Pick<AdminOrderDetail, "needs_review">>,
): AdminOrderRow {
  return {
    ...row,
    status: updated.status,
    display_status: updated.display_status,
    payment_status: updated.payment_status,
    // confirming a flagged order clears the review; a list row follows the server's answer
    needs_review: updated.needs_review ?? row.needs_review,
    risk_reasons: updated.needs_review === false ? [] : row.risk_reasons,
  };
}

/** "pending_confirmation" -> "Pending confirmation", for history rows (they carry machine statuses, not labels). */
export function humanizeStatus(code: string | null): string {
  if (!code) return "";
  const text = code.replace(/_/g, " ");
  return text.charAt(0).toUpperCase() + text.slice(1);
}

// ---------------------------------------------------------------------------
// Error mapping
// ---------------------------------------------------------------------------

export type OrderFailure =
  | { kind: "not_found" }
  | { kind: "not_cancellable"; reason: "dispatched" | "completed" | null }
  | { kind: "invalid_transition"; from: string | null; to: string | null }
  | { kind: "forbidden" }
  | { kind: "unauthenticated" }
  | { kind: "rate_limited" }
  | { kind: "validation"; fields: Record<string, string> }
  | { kind: "network" }
  | { kind: "other"; message: string; requestId?: string };

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

/** Turns a failed order call into a state the page can render. Branches on `code`, never on the message. */
export function classifyOrderError(error: unknown): OrderFailure {
  if (!(error instanceof ApiError)) return { kind: "other", message: error instanceof Error ? error.message : "Unexpected error" };
  switch (error.code) {
    case "NETWORK_ERROR":
      return { kind: "network" };
    case "NOT_FOUND":
      return { kind: "not_found" };
    case "ORDER_NOT_CANCELLABLE": {
      const e = error.errors;
      const reason = isRecord(e) && e.reason === "dispatched" ? "dispatched" : isRecord(e) && e.status === "completed" ? "completed" : null;
      return { kind: "not_cancellable", reason };
    }
    case "INVALID_STATUS_TRANSITION": {
      const e = error.errors;
      return { kind: "invalid_transition", from: isRecord(e) && typeof e.from === "string" ? e.from : null, to: isRecord(e) && typeof e.to === "string" ? e.to : null };
    }
    case "FORBIDDEN":
      return { kind: "forbidden" };
    case "UNAUTHENTICATED":
      return { kind: "unauthenticated" };
    case "RATE_LIMITED":
      return { kind: "rate_limited" };
    case "VALIDATION_FAILED": {
      const fields: Record<string, string> = {};
      for (const [key, value] of Object.entries(error.errors ?? {})) {
        if (Array.isArray(value) && value.length) fields[key] = String(value[0]);
      }
      return { kind: "validation", fields };
    }
    default:
      if (error.status === 404) return { kind: "not_found" };
      if (error.status === 429) return { kind: "rate_limited" };
      return { kind: "other", message: error.message, requestId: error.requestId };
  }
}

/** One sentence for a failure, in the reader's language. Server messages are only used for `other`. */
export function orderFailureText(failure: OrderFailure, language: Language): string {
  const bn = language === "bn";
  switch (failure.kind) {
    case "not_found":
      return bn ? "এই তথ্যের সাথে মেলে এমন কোনো অর্ডার পাওয়া যায়নি।" : "No order matches those details.";
    case "not_cancellable":
      if (failure.reason === "dispatched") {
        return bn
          ? "অর্ডারটি ইতিমধ্যে কুরিয়ারের কাছে হস্তান্তর করা হয়েছে, তাই আর বাতিল করা যাবে না। পণ্য পেয়ে রিটার্ন করতে পারবেন।"
          : "This order has already been handed to the courier, so it can no longer be cancelled. You can refuse or return it on delivery.";
      }
      if (failure.reason === "completed") return bn ? "অর্ডারটি সম্পন্ন হয়ে গেছে, তাই বাতিল করা যাবে না।" : "This order is already completed, so it cannot be cancelled.";
      return bn ? "এই অর্ডারটি আর বাতিল করা যাবে না।" : "This order can no longer be cancelled.";
    case "invalid_transition":
      return bn ? "অর্ডারটির অবস্থা ইতিমধ্যে বদলে গেছে। নতুন অবস্থা দেখানো হয়েছে।" : "The order has already changed. The latest status is shown.";
    case "forbidden":
      return bn ? "এই কাজের অনুমতি আপনার নেই।" : "You do not have permission to do this.";
    case "unauthenticated":
      return bn ? "সেশন শেষ হয়েছে। আবার সাইন ইন করুন।" : "Your session has ended. Please sign in again.";
    case "rate_limited":
      return bn ? "অনেকবার চেষ্টা করা হয়েছে। এক মিনিট পরে আবার চেষ্টা করুন।" : "Too many attempts. Please wait a minute and try again.";
    case "validation":
      return Object.values(failure.fields)[0] ?? (bn ? "তথ্যগুলো ঠিক করে আবার চেষ্টা করুন।" : "Please check the details and try again.");
    case "network":
      return bn ? "সার্ভারে সংযোগ করা যাচ্ছে না। ইন্টারনেট দেখে আবার চেষ্টা করুন।" : "Could not reach the store. Check your connection and try again.";
    case "other":
      return failure.message;
  }
}
