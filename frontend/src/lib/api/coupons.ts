/**
 * Coupons: the admin CRUD, the public offers list, and the words for every coupon rejection.
 * Endpoints: docs/API_CONTRACT.md §5.20 (admin and public), §5.14 (cart), §5.16 (quote), §4 (codes).
 *
 * Money is integer poisha. Staff type taka and percent as text; both are converted by string maths
 * (`parseTakaToPoisha`, `parsePercentToBps`), never `Number(text) * 100`.
 */

import type { Language } from "@/types";
import { toCsv } from "./bulk";
import { api, type Paginated } from "./client";
import { formatMoney, type Money } from "./money";
import { firstFieldErrors, parseTakaToPoisha, poishaToTakaText } from "./admin-catalog";

// ---------------------------------------------------------------------------
// Percent text <-> basis points
// ---------------------------------------------------------------------------

const BANGLA_DIGITS = "০১২৩৪৫৬৭৮৯";

/**
 * "10" -> 1000, "12.5" -> 1250, "0.01" -> 1, "100" -> 10000. Null for anything that is not a percentage
 * between 0.01 and 100 with at most two decimals. String and integer work only.
 */
export function parsePercentToBps(input: string): number | null {
  const text = input
    .trim()
    .replace(/%$/, "")
    .trim()
    .replace(/[০-৯]/g, (d) => String(BANGLA_DIGITS.indexOf(d)));
  const match = /^(\d+)(?:\.(\d{1,2}))?$/.exec(text);
  if (!match) return null;
  const bps = Number(match[1]) * 100 + Number((match[2] ?? "").padEnd(2, "0") || 0);
  return bps >= 1 && bps <= 10000 ? bps : null;
}

/** 1000 -> "10", 1250 -> "12.5", 1 -> "0.01": what an input shows, and what the offer card prints before "%". */
export function bpsToPercentText(bps: number): string {
  const whole = Math.trunc(bps / 100);
  const frac = bps % 100;
  if (frac === 0) return String(whole);
  const digits = String(frac).padStart(2, "0").replace(/0$/, "");
  return `${whole}.${digits}`;
}

// ---------------------------------------------------------------------------
// Wire types
// ---------------------------------------------------------------------------

export type CouponType = "fixed" | "percentage" | "free_delivery";
export const COUPON_TYPES: CouponType[] = ["fixed", "percentage", "free_delivery"];

export type CouponStatus = "active" | "inactive" | "scheduled" | "expired" | "exhausted";
export const COUPON_STATUSES: CouponStatus[] = ["active", "inactive", "scheduled", "expired", "exhausted"];

export interface AdminCoupon {
  id: number;
  code: string;
  name_en: string;
  name_bn: string;
  description_en: string | null;
  description_bn: string | null;
  type: CouponType;
  value: Money | null;
  value_bps: number | null;
  max_discount_amount: Money | null;
  min_order_amount: Money;
  usage_limit: number | null;
  usage_limit_per_customer: number | null;
  used_count: number;
  /** Orders that hold a use now (a cancelled order gives its use back). */
  redeemed_count: number;
  /** Item discount given on those orders. */
  total_discount: Money;
  first_order_only: boolean;
  is_public: boolean;
  is_active: boolean;
  status: CouponStatus;
  starts_at: string | null;
  ends_at: string | null;
  product_ids: number[];
  category_ids: number[];
  created_at: string;
  updated_at: string;
}

export interface CouponRedemption {
  id: number;
  order_id: string | null;
  order_number: string | null;
  customer_phone: string | null;
  discount_amount: Money;
  delivery_discount: Money;
  state: "active" | "released";
  redeemed_at: string;
  released_at: string | null;
}

export const MAX_BULK_COUPONS = 500;

export interface BulkGenerateCheck {
  prefix: string;
  count: number;
  errors: { prefix?: string; count?: string };
}

/** Prefix 2 to 20 of A-Z 0-9 _ -, count 1 to 500: the server's rules, checked before the call. */
export function checkBulkGenerate(prefixText: string, countText: string): BulkGenerateCheck {
  const prefix = prefixText.trim().toUpperCase();
  const errors: BulkGenerateCheck["errors"] = {};
  if (!/^[A-Z0-9_-]{2,20}$/.test(prefix)) errors.prefix = "Use 2 to 20 characters: letters, digits, - or _.";
  const count = /^\d+$/.test(countText.trim()) ? Number(countText.trim()) : NaN;
  if (!(count >= 1 && count <= MAX_BULK_COUPONS)) errors.count = `Enter a whole number from 1 to ${MAX_BULK_COUPONS}.`;
  return { prefix, count: Number.isNaN(count) ? 0 : count, errors };
}

/** The generated codes as a CSV (code, name, type, status), ready to download. */
export function generatedCouponsCsv(coupons: Pick<AdminCoupon, "code" | "name_en" | "type" | "status">[]): string {
  return toCsv(["code", "name", "type", "status"], coupons.map((c) => [c.code, c.name_en, c.type, c.status]));
}

export interface PublicCoupon {
  code: string;
  name_en: string;
  name_bn: string;
  description_en: string | null;
  description_bn: string | null;
  type: CouponType;
  value: Money | null;
  value_bps: number | null;
  max_discount_amount: Money | null;
  min_order_amount: Money;
  first_order_only: boolean;
  restricted: boolean;
  starts_at: string | null;
  ends_at: string | null;
}

export interface CouponQuery {
  q?: string;
  type?: CouponType | "";
  status?: CouponStatus | "";
  isPublic?: "" | "1" | "0";
  /** `created_at`, `code`, `used_count`, `starts_at`, `ends_at`, `name_en`; a leading `-` is descending. */
  sort?: string;
  page?: number;
  perPage?: number;
}

// ---------------------------------------------------------------------------
// Form <-> payload
// ---------------------------------------------------------------------------

export interface CouponForm {
  code: string;
  nameEn: string;
  nameBn: string;
  descriptionEn: string;
  descriptionBn: string;
  type: CouponType;
  /** Taka text, fixed type. */
  valueTaka: string;
  /** Percent text, percentage type. */
  percent: string;
  /** Taka text, percentage type; empty = no cap. */
  maxDiscountTaka: string;
  minOrderTaka: string;
  usageLimit: string;
  usageLimitPerCustomer: string;
  firstOrderOnly: boolean;
  isPublic: boolean;
  isActive: boolean;
  /** `datetime-local` values in the staff member's own time zone; empty = no bound. */
  startsAt: string;
  endsAt: string;
  productIds: number[];
  categoryIds: number[];
}

export const emptyCouponForm = (): CouponForm => ({
  code: "",
  nameEn: "",
  nameBn: "",
  descriptionEn: "",
  descriptionBn: "",
  type: "fixed",
  valueTaka: "",
  percent: "",
  maxDiscountTaka: "",
  minOrderTaka: "0",
  usageLimit: "",
  usageLimitPerCustomer: "",
  firstOrderOnly: false,
  isPublic: true,
  isActive: true,
  startsAt: "",
  endsAt: "",
  productIds: [],
  categoryIds: [],
});

const pad = (n: number): string => String(n).padStart(2, "0");

/** ISO 8601 from the API -> "2026-12-31T23:59" in the browser's time zone, for a datetime-local input. */
export function isoToLocalInput(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** "2026-12-31T23:59" (browser time zone) -> UTC ISO 8601; null for empty, undefined for unreadable. */
export function localInputToIso(value: string): string | null | undefined {
  if (!value.trim()) return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? undefined : d.toISOString();
}

export function couponToForm(c: AdminCoupon): CouponForm {
  return {
    code: c.code,
    nameEn: c.name_en,
    nameBn: c.name_bn,
    descriptionEn: c.description_en ?? "",
    descriptionBn: c.description_bn ?? "",
    type: c.type,
    valueTaka: c.value ? poishaToTakaText(c.value.amount) : "",
    percent: c.value_bps !== null ? bpsToPercentText(c.value_bps) : "",
    maxDiscountTaka: c.max_discount_amount ? poishaToTakaText(c.max_discount_amount.amount) : "",
    minOrderTaka: poishaToTakaText(c.min_order_amount.amount),
    usageLimit: c.usage_limit === null ? "" : String(c.usage_limit),
    usageLimitPerCustomer: c.usage_limit_per_customer === null ? "" : String(c.usage_limit_per_customer),
    firstOrderOnly: c.first_order_only,
    isPublic: c.is_public,
    isActive: c.is_active,
    startsAt: isoToLocalInput(c.starts_at),
    endsAt: isoToLocalInput(c.ends_at),
    productIds: [...c.product_ids],
    categoryIds: [...c.category_ids],
  };
}

export type CouponFormResult = { ok: true; payload: Record<string, unknown> } | { ok: false; errors: Record<string, string> };

const CODE_PATTERN = /^[A-Z0-9_-]{3,40}$/;

/** Whole number >= 1 (or empty = null); undefined when the text is something else. */
function parseLimit(text: string): number | null | undefined {
  const t = text.trim();
  if (!t) return null;
  if (!/^\d+$/.test(t)) return undefined;
  const n = Number(t);
  return n >= 1 && n <= 2_000_000_000 ? n : undefined;
}

/**
 * Checks the form and builds the request body. Keys of `errors` are the API's field names, so the
 * same keys carry both local and server (422) messages. With `original` (an edit) the code is only
 * sent when it changed, so saving a used coupon never trips COUPON_IN_USE on an unchanged code.
 */
export function couponFormToPayload(form: CouponForm, original?: Pick<AdminCoupon, "code">): CouponFormResult {
  const errors: Record<string, string> = {};
  const code = form.code.trim().toUpperCase().replace(/\s+/g, "");
  if (!CODE_PATTERN.test(code)) errors.code = "3 to 40 characters: A-Z, 0-9, _ and -.";
  if (!form.nameEn.trim()) errors.name_en = "Required.";
  if (!form.nameBn.trim()) errors.name_bn = "Required.";

  const payload: Record<string, unknown> = {
    name_en: form.nameEn.trim(),
    name_bn: form.nameBn.trim(),
    description_en: form.descriptionEn.trim() || null,
    description_bn: form.descriptionBn.trim() || null,
    type: form.type,
    first_order_only: form.firstOrderOnly,
    is_public: form.isPublic,
    is_active: form.isActive,
    product_ids: form.productIds,
    category_ids: form.categoryIds,
  };
  if (!original || original.code !== code) payload.code = code;

  if (form.type === "fixed") {
    const value = parseTakaToPoisha(form.valueTaka);
    if (value === null || value < 1) errors.value = "Enter an amount in taka, for example 200 or 150.50.";
    else payload.value = value;
  } else if (form.type === "percentage") {
    const bps = parsePercentToBps(form.percent);
    if (bps === null) errors.value_bps = "Enter a percentage between 0.01 and 100.";
    else payload.value_bps = bps;
    if (form.maxDiscountTaka.trim()) {
      const cap = parseTakaToPoisha(form.maxDiscountTaka);
      if (cap === null || cap < 1) errors.max_discount_amount = "Enter an amount in taka, or leave empty for no cap.";
      else payload.max_discount_amount = cap;
    } else {
      payload.max_discount_amount = null;
    }
  }

  const min = parseTakaToPoisha(form.minOrderTaka.trim() || "0");
  if (min === null) errors.min_order_amount = "Enter an amount in taka.";
  else payload.min_order_amount = min;

  const total = parseLimit(form.usageLimit);
  if (total === undefined) errors.usage_limit = "A whole number of 1 or more, or empty for unlimited.";
  else payload.usage_limit = total;
  const each = parseLimit(form.usageLimitPerCustomer);
  if (each === undefined) errors.usage_limit_per_customer = "A whole number of 1 or more, or empty for unlimited.";
  else payload.usage_limit_per_customer = each;

  const starts = localInputToIso(form.startsAt);
  if (starts === undefined) errors.starts_at = "Not a valid date and time.";
  else payload.starts_at = starts;
  const ends = localInputToIso(form.endsAt);
  if (ends === undefined) errors.ends_at = "Not a valid date and time.";
  else payload.ends_at = ends;
  if (typeof starts === "string" && typeof ends === "string" && Date.parse(ends) <= Date.parse(starts)) {
    errors.ends_at = "The end must be after the start.";
  }

  return Object.keys(errors).length ? { ok: false, errors } : { ok: true, payload };
}

/** Field errors of a 422: `product_ids.2` and the like are folded onto their field. */
export function couponFieldErrors(errors: Record<string, unknown> | undefined): Record<string, string> {
  const flat = firstFieldErrors(errors);
  const out: Record<string, string> = {};
  for (const [key, message] of Object.entries(flat)) {
    const field = key.split(".")[0];
    if (!out[field]) out[field] = message;
  }
  return out;
}

// ---------------------------------------------------------------------------
// Admin wrappers
// ---------------------------------------------------------------------------

const staff = { auth: "staff" as const };

export const adminCoupons = {
  list: (query: CouponQuery = {}): Promise<Paginated<AdminCoupon>> =>
    api.paginated<AdminCoupon>("/admin/coupons", {
      ...staff,
      query: {
        q: query.q?.trim() || undefined,
        type: query.type || undefined,
        status: query.status || undefined,
        is_public: query.isPublic || undefined,
        sort: query.sort || undefined,
        page: query.page,
        per_page: query.perPage ?? 20,
      },
    }),
  get: (id: number) => api.get<AdminCoupon>(`/admin/coupons/${id}`, staff),
  create: (payload: Record<string, unknown>) => api.post<AdminCoupon>("/admin/coupons", payload, staff),
  update: (id: number, payload: Record<string, unknown>) => api.patch<AdminCoupon>(`/admin/coupons/${id}`, payload, staff),
  activate: (id: number) => api.post<AdminCoupon>(`/admin/coupons/${id}/activate`, undefined, staff),
  deactivate: (id: number) => api.post<AdminCoupon>(`/admin/coupons/${id}/deactivate`, undefined, staff),
  /** Redemption history; `state` active or released (the order was cancelled). `sort`: `created_at`, `discount_amount`. */
  redemptions: (id: number, query: { state?: "" | "active" | "released"; sort?: string; page?: number; perPage?: number } = {}): Promise<Paginated<CouponRedemption>> =>
    api.paginated<CouponRedemption>(`/admin/coupons/${id}/redemptions`, {
      ...staff,
      query: { state: query.state || undefined, sort: query.sort || undefined, page: query.page && query.page > 1 ? query.page : undefined, per_page: query.perPage ?? 20 },
    }),
  /** A copy with the same terms, inactive, used_count 0. The code defaults to `<CODE>-COPY`. */
  duplicate: (id: number, code?: string) => api.post<AdminCoupon>(`/admin/coupons/${id}/duplicate`, code?.trim() ? { code: code.trim().toUpperCase() } : {}, staff),
  /** The fields of a coupon without `code`, plus `prefix` and `count` (1 to 500). Answers the created coupons. */
  bulkGenerate: (payload: Record<string, unknown>) => api.post<AdminCoupon[]>("/admin/coupons/bulk-generate", payload, staff),
  /** Refused with COUPON_IN_USE (409) once the coupon has been used: deactivate it instead. */
  remove: (id: number) => api.delete<null>(`/admin/coupons/${id}`, staff),
};

// ---------------------------------------------------------------------------
// Public wrapper
// ---------------------------------------------------------------------------

export const couponsApi = {
  /** The offers list: public, switched on, in window, with uses left. No auth. */
  publicList: (signal?: AbortSignal) => api.get<PublicCoupon[]>("/coupons", { signal }),
};

// ---------------------------------------------------------------------------
// Words
// ---------------------------------------------------------------------------

export const couponTypeLabel = (type: CouponType, language: Language = "en"): string => {
  const labels: Record<CouponType, { en: string; bn: string }> = {
    fixed: { en: "Fixed amount", bn: "নির্দিষ্ট টাকা" },
    percentage: { en: "Percentage", bn: "শতাংশ" },
    free_delivery: { en: "Free delivery", bn: "ফ্রি ডেলিভারি" },
  };
  return labels[type][language];
};

export const couponStatusLabel = (status: CouponStatus): string =>
  ({ active: "Active", inactive: "Inactive", scheduled: "Scheduled", expired: "Expired", exhausted: "Used up" })[status];

/** What the shopper-facing code of a rejection needs to be put into words. */
export interface CouponErrorInput {
  code: string;
  /** The server's own sentence (already in the request language); the fallback for codes without copy here. */
  message?: string | null;
  /** `errors` of the 422 (or `errors.details`): `short_by`, `starts_at`, `ends_at`, `usage_limit_per_customer`. */
  details?: Record<string, unknown> | null;
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

function asMoney(v: unknown): Money | null {
  return isRecord(v) && typeof v.amount === "number" ? { amount: v.amount, currency: "BDT" } : null;
}

/** The detail bag of an ApiError: contract §4 puts it directly in `errors`; `errors.details` is also read. */
export function couponDetails(errors: Record<string, unknown> | undefined): Record<string, unknown> | null {
  if (!errors) return null;
  return isRecord(errors.details) ? { ...errors, ...errors.details } : errors;
}

function dateText(iso: unknown, language: Language): string | null {
  if (typeof iso !== "string") return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return new Intl.DateTimeFormat(language === "bn" ? "bn-BD" : "en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Dhaka" }).format(d);
}

/** True for codes that mean "this coupon cannot be used": the ones with copy here. */
export const isCouponErrorCode = (code: string | null | undefined): boolean => typeof code === "string" && code.startsWith("COUPON_");

/** One sentence for a coupon rejection, in the shopper's language. Unknown codes use the server's own message. */
export function couponErrorText(input: CouponErrorInput, language: Language): string {
  const bn = language === "bn";
  const d = input.details ?? {};
  switch (input.code) {
    case "COUPON_INVALID":
      return bn ? "এই কুপন কোডটি সঠিক নয় বা এখন চালু নেই।" : "This coupon code is not valid.";
    case "COUPON_NOT_STARTED": {
      const when = dateText(d.starts_at, language);
      return bn ? `এই কুপন এখনো শুরু হয়নি।${when ? ` শুরু: ${when}।` : ""}` : `This coupon has not started yet.${when ? ` It starts on ${when}.` : ""}`;
    }
    case "COUPON_EXPIRED":
      return bn ? "এই কুপনের মেয়াদ শেষ হয়ে গেছে।" : "This coupon has expired.";
    case "COUPON_USAGE_LIMIT":
      return bn ? "এই কুপনটি আর ব্যবহার করা যাবে না, সব ব্যবহার শেষ।" : "This coupon has been fully used and is no longer available.";
    case "COUPON_FIRST_ORDER_ONLY":
      return bn ? "এই কুপন শুধু আপনার প্রথম অর্ডারের জন্য।" : "This coupon is only for your first order.";
    case "COUPON_CUSTOMER_LIMIT":
      return bn ? "আপনি এই কুপন ব্যবহারের সর্বোচ্চ সীমায় পৌঁছে গেছেন।" : "You have already used this coupon the maximum number of times.";
    case "COUPON_NOT_APPLICABLE":
      return bn ? "এই কুপন আপনার কার্টের পণ্যগুলোতে প্রযোজ্য নয়।" : "This coupon does not apply to the items in your cart.";
    case "COUPON_MIN_SPEND": {
      const short = asMoney(d.short_by);
      if (short) return bn ? `কুপনটি ব্যবহার করতে আরও ${formatMoney(short, language)} এর পণ্য যোগ করুন।` : `Add ${formatMoney(short, language)} more to use this coupon.`;
      const min = asMoney(d.min_order_amount);
      if (min) return bn ? `কুপনটির জন্য ন্যূনতম অর্ডার ${formatMoney(min, language)}।` : `This coupon needs a minimum order of ${formatMoney(min, language)}.`;
      return input.message || (bn ? "কুপনটির ন্যূনতম অর্ডার মূল্যে পৌঁছায়নি।" : "Your cart is below this coupon's minimum order.");
    }
    default:
      return input.message || (bn ? "কুপনটি প্রয়োগ করা যায়নি। আবার চেষ্টা করুন।" : "The coupon could not be applied. Please try again.");
  }
}
