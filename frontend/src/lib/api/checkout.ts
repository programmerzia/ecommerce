/**
 * Checkout and payment methods. Endpoints: docs/API_CONTRACT.md §5.16.
 *
 * The server quotes and decides. Nothing here adds up money: the quote's lines, subtotal, discount,
 * delivery charge, tax and grand total are shown as they arrive, and `expected_total` is the last
 * quote's `grand_total` handed back untouched.
 */

import type { Language } from "@/types";
import { api, ApiError, newIdempotencyKey, hasSession } from "./client";
import { guestToken } from "./cart";
import { formatMoney, type Money } from "./money";
import { couponDetails, couponErrorText, isCouponErrorCode, type CouponErrorInput } from "./coupons";

// ---------------------------------------------------------------------------
// Wire types
// ---------------------------------------------------------------------------

export type PaymentMethodCode = "cod" | "bkash" | "nagad" | "card";

export interface QuoteLine {
  variant_id: number;
  product_id: number;
  product_slug: string;
  sku: string;
  name_en: string;
  name_bn: string;
  variant_label_en: string;
  variant_label_bn: string;
  image: string | null;
  thumbnail_url: string | null;
  quantity: number;
  unit_price: Money;
  line_total: Money;
  discount_amount: Money;
  tax_amount: Money;
}

export interface CheckoutQuote {
  payment_method: PaymentMethodCode;
  lines: QuoteLine[];
  item_count: number;
  subtotal: Money;
  discount_total: Money;
  delivery_charge: Money;
  tax_total: Money;
  /** Prices already contain the VAT (show "VAT included"), or it was added on top. */
  tax_inclusive: boolean;
  vat_rate_bp: number;
  grand_total: Money;
  free_delivery: { applied: boolean; reason: "threshold" | "coupon" | null; threshold: Money };
  delivery: {
    upazila_id: number;
    zone: { code: string; name_en: string; name_bn: string };
    base_fee: Money;
    eta_days: { min: number; max: number };
  };
  coupon: { code: string; valid: boolean; error_code: string | null; message: string | null; discount: Money; free_delivery: boolean } | null;
  cod: { available: boolean; reasons: string[]; limit: Money; /** COD refused below this total; 0 = no minimum. */ min_order?: Money };
}

export interface PaymentMethodInfo {
  code: PaymentMethodCode;
  name_en: string;
  name_bn: string;
  online: boolean;
  available: boolean;
  /** null when available; `method_disabled` or a COD reason otherwise. */
  reason: string | null;
}

export interface PaymentMethodsResponse {
  methods: PaymentMethodInfo[];
  grand_total: Money;
  cod_limit: Money;
}

export interface PlaceOrderBody {
  customer: { name: string; phone: string; email: string | null };
  address: { upazila_id: number; address_line: string; landmark: string | null; recipient_name: string; phone: string };
  payment_method: PaymentMethodCode;
  expected_total: Money;
  note: string | null;
  channel: "web";
}

export interface PlacedOrder {
  order: {
    id: string;
    order_number: string;
    status: string;
    display_status: string;
    grand_total: Money;
    placed_at: string;
  };
  payment: {
    id: string;
    method: PaymentMethodCode;
    status: string;
    amount: Money;
    redirect_url: string | null;
  };
}

// ---------------------------------------------------------------------------
// Wrappers
// ---------------------------------------------------------------------------

/** Same owner rule as the cart: the customer's Bearer token, else the guest token the cart created. */
function owner() {
  return { auth: "customer" as const, guestToken: hasSession("customer") ? undefined : guestToken.get() ?? undefined };
}

export const checkoutApi = {
  calculate: (upazilaId: number, paymentMethod: PaymentMethodCode, signal?: AbortSignal) =>
    api.post<CheckoutQuote>("/checkout/calculate", { upazila_id: upazilaId, payment_method: paymentMethod }, { ...owner(), signal }),

  paymentMethods: (upazilaId: number, signal?: AbortSignal) =>
    api.get<PaymentMethodsResponse>("/payment/methods", { ...owner(), query: { upazila_id: upazilaId }, signal }),

  placeOrder: (body: PlaceOrderBody, idempotencyKey: string) =>
    api.post<PlacedOrder>("/checkout/place-order", body, { ...owner(), idempotencyKey }),
};

// ---------------------------------------------------------------------------
// Idempotency key per checkout attempt
// ---------------------------------------------------------------------------

/**
 * One key per attempt. The key is bound to the exact request body: a retry of the same body (after a
 * network failure, say) reuses the key so the server replays instead of placing a second order; any
 * change to the body (a re-confirmed total, an edited address) is a new attempt and gets a new key,
 * because the server refuses a key reused with different content (IDEMPOTENCY_KEY_REUSED).
 */
export function createAttemptKeys(generate: () => string = newIdempotencyKey) {
  let current: { fingerprint: string; key: string } | null = null;
  return {
    keyFor(body: unknown): string {
      const fingerprint = JSON.stringify(body);
      if (!current || current.fingerprint !== fingerprint) current = { fingerprint, key: generate() };
      return current.key;
    },
    /** After a placed order, or when the shopper starts over. */
    reset(): void {
      current = null;
    },
  };
}

// ---------------------------------------------------------------------------
// Error mapping
// ---------------------------------------------------------------------------

export interface ShortLine {
  variant_id: number;
  requested: number;
  available: number;
}

export type CheckoutFailure =
  | { kind: "total_changed"; quote: CheckoutQuote; expected: Money | null }
  | { kind: "out_of_stock"; lines: ShortLine[] }
  | { kind: "cod_not_available"; reasons: string[]; minOrder?: Money | null }
  | { kind: "cart_empty" }
  | { kind: "coupon"; coupon: CouponErrorInput }
  | { kind: "location_not_serviceable" }
  | { kind: "payment_method_unavailable" }
  /** COD refused for this phone (ORD-07). Never worded as "blocked" to the shopper. */
  | { kind: "phone_blocked" }
  | { kind: "validation"; fields: Record<string, string> }
  | { kind: "network" }
  | { kind: "rate_limited" }
  | { kind: "other"; message: string; requestId?: string };

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

/** Turns a failed checkout call into a state the page can render. Branches on `code`, never on the message. */
export function classifyCheckoutError(error: unknown): CheckoutFailure {
  if (!(error instanceof ApiError)) return { kind: "other", message: error instanceof Error ? error.message : "Unexpected error" };
  const errors = error.errors;
  // Place-order refused its stored coupon (any COUPON_* code): nothing was written, the quote shows the coupon's state.
  if (isCouponErrorCode(error.code)) {
    return { kind: "coupon", coupon: { code: error.code, message: error.message, details: couponDetails(errors) } };
  }
  switch (error.code) {
    case "NETWORK_ERROR":
      return { kind: "network" };
    case "CHECKOUT_TOTAL_CHANGED":
      if (isRecord(errors) && isRecord(errors.quote)) {
        return { kind: "total_changed", quote: errors.quote as unknown as CheckoutQuote, expected: isRecord(errors.expected_total) ? (errors.expected_total as unknown as Money) : null };
      }
      return { kind: "other", message: error.message, requestId: error.requestId };
    case "OUT_OF_STOCK": {
      const raw = isRecord(errors) && Array.isArray(errors.lines) ? errors.lines : [];
      const lines = raw.filter(isRecord).map((l) => ({ variant_id: Number(l.variant_id), requested: Number(l.requested), available: Number(l.available) }));
      return { kind: "out_of_stock", lines };
    }
    case "COD_NOT_AVAILABLE":
      return {
        kind: "cod_not_available",
        reasons: isRecord(errors) && Array.isArray(errors.reasons) ? errors.reasons.map(String) : [],
        ...(isRecord(errors) && isRecord(errors.cod_min_order) && typeof errors.cod_min_order.amount === "number" ? { minOrder: errors.cod_min_order as unknown as Money } : {}),
      };
    case "CART_EMPTY":
      return { kind: "cart_empty" };
    case "LOCATION_NOT_SERVICEABLE":
      return { kind: "location_not_serviceable" };
    case "PAYMENT_METHOD_UNAVAILABLE":
      return { kind: "payment_method_unavailable" };
    case "PHONE_BLOCKED":
      return { kind: "phone_blocked" };
    case "RATE_LIMITED":
      return { kind: "rate_limited" };
    case "VALIDATION_FAILED": {
      const fields: Record<string, string> = {};
      for (const [key, value] of Object.entries(errors ?? {})) {
        if (Array.isArray(value) && value.length) fields[key] = String(value[0]);
      }
      return { kind: "validation", fields };
    }
    default:
      return { kind: "other", message: error.message, requestId: error.requestId };
  }
}

/** Which form field a server validation key belongs to. */
export type CheckoutField = "name" | "phone" | "email" | "address" | "recipient" | "note";
const FIELD_OF: Record<string, CheckoutField> = {
  "customer.name": "name",
  "customer.phone": "phone",
  "customer.email": "email",
  "address.address_line": "address",
  "address.landmark": "address",
  "address.phone": "phone",
  "address.recipient_name": "name",
  note: "note",
};

export function validationByField(fields: Record<string, string>): Partial<Record<CheckoutField, string>> {
  const out: Partial<Record<CheckoutField, string>> = {};
  for (const [key, message] of Object.entries(fields)) {
    const field = FIELD_OF[key];
    if (field && !out[field]) out[field] = message;
  }
  return out;
}

// ---------------------------------------------------------------------------
// Human text for the server's reason codes
// ---------------------------------------------------------------------------

const REASONS: Record<string, { en: string; bn: string }> = {
  method_disabled: { en: "Not available yet", bn: "এখনো চালু হয়নি" },
  zone_not_supported: { en: "Cash on delivery is not offered in your area", bn: "আপনার এলাকায় ক্যাশ অন ডেলিভারি নেই" },
  product_not_eligible: { en: "An item in your cart cannot be paid for on delivery", bn: "কার্টের একটি পণ্যে ক্যাশ অন ডেলিভারি প্রযোজ্য নয়" },
  order_value_above_limit: { en: "The order is above the cash on delivery limit", bn: "অর্ডারের মূল্য ক্যাশ অন ডেলিভারির সীমার বেশি" },
  order_value_below_minimum: { en: "The order is below the cash on delivery minimum", bn: "অর্ডারের মূল্য ক্যাশ অন ডেলিভারির সর্বনিম্ন সীমার কম" },
};

export function reasonText(reason: string | null | undefined, language: Language, codMinOrder?: Money | null): string {
  if (!reason) return "";
  // The minimum is a number the shopper needs to see, so the sentence carries it when the server told us.
  if (reason === "order_value_below_minimum" && codMinOrder && codMinOrder.amount > 0) {
    return language === "bn"
      ? `ক্যাশ অন ডেলিভারির জন্য কমপক্ষে ${formatMoney(codMinOrder, language)} মূল্যের অর্ডার দিতে হবে`
      : `Cash on delivery needs an order of at least ${formatMoney(codMinOrder, language)}`;
  }
  const known = REASONS[reason];
  if (known) return known[language];
  return language === "bn" ? "এই মাধ্যমটি এখন ব্যবহার করা যাচ্ছে না" : "This method is not available right now";
}

// ---------------------------------------------------------------------------
// Receipt handed to the confirmation screen
// ---------------------------------------------------------------------------

export interface OrderReceipt {
  id: string;
  order_number: string;
  grand_total: Money;
  payment_method: PaymentMethodCode;
  payment_status: string;
  display_status: string;
  placed_at: string;
  customer_phone: string;
  customer_name: string;
  address_line: string;
  /** English place names for display ("Dhanmondi, Dhaka"). */
  area: string;
}

const RECEIPT_KEY = "bd_ecom_last_order";

export const receiptStore = {
  save(receipt: OrderReceipt): void {
    try {
      window.sessionStorage.setItem(RECEIPT_KEY, JSON.stringify(receipt));
    } catch {
      // storage unavailable: the confirmation screen falls back to a plain "order placed" message
    }
  },
  /** The receipt for this order id, or null (another order, nothing stored, storage blocked). */
  get(orderId: string): OrderReceipt | null {
    try {
      const raw = window.sessionStorage.getItem(RECEIPT_KEY);
      if (!raw) return null;
      const parsed: unknown = JSON.parse(raw);
      return isRecord(parsed) && parsed.id === orderId ? (parsed as unknown as OrderReceipt) : null;
    } catch {
      return null;
    }
  },
};

// ---------------------------------------------------------------------------
// Messages for the failures that have no data of their own to show
// ---------------------------------------------------------------------------

/** One sentence for a failure, in the shopper's language. Server `message`s are only used for `other`. */
export function failureText(failure: CheckoutFailure, language: Language): string {
  const bn = language === "bn";
  switch (failure.kind) {
    case "cod_not_available":
      return failure.reasons.length
        ? reasonText(failure.reasons[0], language, failure.minOrder)
        : bn ? "এই অর্ডারে ক্যাশ অন ডেলিভারি পাওয়া যাবে না।" : "Cash on delivery is not available for this order.";
    case "coupon":
      return couponErrorText(failure.coupon, language);
    case "cart_empty":
      return bn ? "আপনার কার্ট খালি। পণ্য যোগ করে আবার চেষ্টা করুন।" : "Your cart is empty. Add items and try again.";
    case "location_not_serviceable":
      return bn ? "দুঃখিত, এই এলাকায় এখনো ডেলিভারি দেওয়া হয় না। অন্য এলাকা বেছে নিন।" : "Sorry, we do not deliver to this area yet. Please choose another area.";
    case "payment_method_unavailable":
      return bn ? "এই পেমেন্ট মাধ্যমটি এখন চালু নেই। অন্য মাধ্যম বেছে নিন।" : "This payment method is not available right now. Please choose another.";
    case "phone_blocked":
      return bn
        ? "দুঃখিত, এই নম্বরে ক্যাশ অন ডেলিভারি অর্ডার নেওয়া যাচ্ছে না। অনুগ্রহ করে আমাদের সাপোর্টে যোগাযোগ করুন।"
        : "Sorry, we cannot take a cash on delivery order for this number. Please contact our support team.";
    case "network":
      return bn ? "সার্ভারে সংযোগ করা যাচ্ছে না। ইন্টারনেট দেখে আবার চেষ্টা করুন। আপনার অর্ডার দুইবার হবে না।" : "Could not reach the store. Check your connection and try again. Your order will not be placed twice.";
    case "rate_limited":
      return bn ? "অনেকবার চেষ্টা করা হয়েছে। এক মিনিট পরে আবার চেষ্টা করুন।" : "Too many attempts. Please wait a minute and try again.";
    case "validation":
      return bn ? "চিহ্নিত তথ্যগুলো ঠিক করে আবার চেষ্টা করুন।" : "Please fix the highlighted details and try again.";
    case "out_of_stock":
      return bn ? "কিছু পণ্য আপনার চাওয়া পরিমাণে আর নেই।" : "Some items are no longer available in the quantity you asked for.";
    case "total_changed":
      return bn ? "মোট মূল্য বদলে গেছে। নতুন মূল্য দেখে নিশ্চিত করুন।" : "The total has changed. Please review it and confirm.";
    case "other":
      return failure.message;
  }
}
