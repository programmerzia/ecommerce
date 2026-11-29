/**
 * Product reviews. Endpoints: docs/API_CONTRACT.md §5.41 (ENG-01 customer and public, ENG-02 admin in admin-engagement.ts).
 * Review ids are ULIDs; an order line is reviewed by its numeric `order_items.id`.
 */

import type { Language } from "@/types";
import { api, ApiError, type PaginationMeta } from "./client";

export type ReviewStatus = "pending" | "approved" | "rejected" | "hidden";
export type ReviewSort = "newest" | "highest" | "lowest";

export interface ReviewImage {
  url: string;
  thumbnail_url: string | null;
}

export interface ReviewReply {
  body_en: string | null;
  body_bn: string | null;
  replied_at: string | null;
}

export interface ReviewProduct {
  id: number;
  slug: string;
  name_en: string;
  name_bn: string;
}

export interface PublicReview {
  id: string;
  rating: number;
  title: string | null;
  body: string;
  reviewer: string;
  verified_purchase: boolean;
  images: ReviewImage[];
  reply: ReviewReply | null;
  created_at: string;
}

export interface MyReview extends Omit<PublicReview, "reviewer"> {
  reviewer?: string;
  status: ReviewStatus;
  order_item_id: number;
  product: ReviewProduct;
  updated_at: string;
}

export type Breakdown = Record<"1" | "2" | "3" | "4" | "5", number>;

export interface ReviewSummary {
  average: number;
  rating_count: number;
  breakdown: Breakdown;
}

export interface EligibleItem {
  order_item_id: number;
  order_number: string;
  product: ReviewProduct;
  variant_label_en: string | null;
  variant_label_bn: string | null;
  image_url: string | null;
  ordered_at: string;
}

export const MAX_REVIEW_IMAGES = 5;
export const REVIEW_BODY_MIN = 3;
export const REVIEW_BODY_MAX = 2000;
export const REVIEW_TITLE_MAX = 150;

// ---------------------------------------------------------------------------
// Pure helpers (tested in tests/engagement-logic.test.mjs)
// ---------------------------------------------------------------------------

/** One bar per star, 5 down to 1: its count and its share of all approved reviews, in whole percent (0 when there are none). */
export function ratingBars(breakdown: Partial<Breakdown> | null | undefined): { stars: number; count: number; percent: number }[] {
  const counts = [5, 4, 3, 2, 1].map((stars) => ({ stars, count: Math.max(0, Math.floor(Number(breakdown?.[String(stars) as keyof Breakdown] ?? 0)) || 0) }));
  const total = counts.reduce((sum, c) => sum + c.count, 0);
  return counts.map((c) => ({ ...c, percent: total === 0 ? 0 : Math.round((c.count / total) * 100) }));
}

/** Reads the summary the API puts in `meta`, tolerating missing fields. */
export function reviewSummaryFrom(meta: Partial<ReviewSummary> | null | undefined): ReviewSummary {
  return {
    average: Number(meta?.average ?? 0) || 0,
    rating_count: Number(meta?.rating_count ?? 0) || 0,
    breakdown: { "1": 0, "2": 0, "3": 0, "4": 0, "5": 0, ...(meta?.breakdown ?? {}) },
  };
}

/** Eligible lines for one product, matched by slug or id. Several come back when the customer bought it more than once. */
export function eligibleForProduct(items: EligibleItem[], product: { slug?: string | null; id?: number | null }): EligibleItem[] {
  return items.filter((i) => (product.slug ? i.product.slug === product.slug : false) || (product.id != null && i.product.id === product.id));
}

export const eligibleByOrderItem = (items: EligibleItem[], orderItemId: number): EligibleItem | undefined => items.find((i) => i.order_item_id === orderItemId);

/** The seller reply in the reader's language, falling back to the other one. Null when there is none. */
export function replyText(reply: ReviewReply | null | undefined, language: Language): string | null {
  if (!reply) return null;
  const text = language === "bn" ? reply.body_bn || reply.body_en : reply.body_en || reply.body_bn;
  return text?.trim() ? text : null;
}

export const reviewProductName = (p: Pick<ReviewProduct, "name_en" | "name_bn">, language: Language): string => (language === "bn" && p.name_bn ? p.name_bn : p.name_en);

export const reviewVariantLabel = (i: Pick<EligibleItem, "variant_label_en" | "variant_label_bn">, language: Language): string =>
  (language === "bn" ? i.variant_label_bn || i.variant_label_en : i.variant_label_en || i.variant_label_bn) ?? "";

export interface ReviewForm {
  rating: number;
  title: string;
  body: string;
  /** Uploaded photos: the upload id goes to the API, the url previews it. */
  images: { id: string; url: string }[];
}

export const emptyReviewForm = (): ReviewForm => ({ rating: 0, title: "", body: "", images: [] });

/** Edit starts from the review as saved. The photos' upload ids are not known, so an untouched gallery is not re-sent. */
export const reviewToForm = (r: MyReview): ReviewForm => ({ rating: r.rating, title: r.title ?? "", body: r.body, images: [] });

export type ReviewFormResult = { ok: true; payload: Record<string, unknown> } | { ok: false; errors: Record<string, string> };

/**
 * The body for POST /order-items/{id}/review and PUT /reviews/{id}. `imagesTouched` is false when editing without changing
 * the photos: leaving `image_ids` out keeps them (sending an empty list would remove them).
 */
export function reviewFormToPayload(form: ReviewForm, language: Language = "en", imagesTouched = true): ReviewFormResult {
  const bn = language === "bn";
  const errors: Record<string, string> = {};
  const body = form.body.trim();
  if (!Number.isInteger(form.rating) || form.rating < 1 || form.rating > 5) errors.rating = bn ? "১ থেকে ৫ তারা বেছে নিন।" : "Choose 1 to 5 stars.";
  if (body.length < REVIEW_BODY_MIN) errors.body = bn ? "রিভিউ অন্তত ৩ অক্ষরের হতে হবে।" : "Write at least 3 characters.";
  if (body.length > REVIEW_BODY_MAX) errors.body = bn ? "রিভিউ ২০০০ অক্ষরের বেশি হতে পারবে না।" : "The review is longer than 2000 characters.";
  if (form.title.trim().length > REVIEW_TITLE_MAX) errors.title = bn ? "শিরোনাম ১৫০ অক্ষরের বেশি হতে পারবে না।" : "The title is longer than 150 characters.";
  if (form.images.length > MAX_REVIEW_IMAGES) errors.images = bn ? "সর্বোচ্চ ৫টি ছবি দেওয়া যায়।" : "You can add up to 5 photos.";
  if (Object.keys(errors).length > 0) return { ok: false, errors };
  const payload: Record<string, unknown> = { rating: form.rating, body };
  const title = form.title.trim();
  if (title) payload.title = title;
  if (imagesTouched) payload.image_ids = form.images.map((i) => i.id);
  return { ok: true, payload };
}

export type ReviewFailure = "not_eligible" | "already_exists" | "validation" | "other";

export function classifyReviewError(e: unknown): ReviewFailure {
  if (!(e instanceof ApiError)) return "other";
  if (e.code === "REVIEW_NOT_ELIGIBLE") return "not_eligible";
  if (e.code === "REVIEW_ALREADY_EXISTS") return "already_exists";
  if (e.code === "VALIDATION_FAILED") return "validation";
  return "other";
}

export function reviewFailureText(kind: ReviewFailure, language: Language): string | null {
  const bn = language === "bn";
  if (kind === "not_eligible") return bn ? "এই পণ্যটি এখনো ডেলিভারি হয়নি, তাই রিভিউ দেওয়া যাচ্ছে না।" : "This item has not been delivered yet, so it cannot be reviewed.";
  if (kind === "already_exists") return bn ? "এই পণ্যের রিভিউ আপনি আগেই দিয়েছেন। \"আমার রিভিউ\" থেকে সম্পাদনা করুন।" : "You have already reviewed this item. Edit it under \"My reviews\".";
  return null;
}

export const REVIEW_STATUS_LABEL: Record<ReviewStatus, { en: string; bn: string }> = {
  pending: { en: "Pending approval", bn: "অনুমোদনের অপেক্ষায়" },
  approved: { en: "Published", bn: "প্রকাশিত" },
  rejected: { en: "Rejected", bn: "বাতিল" },
  hidden: { en: "Hidden", bn: "লুকানো" },
};

// ---------------------------------------------------------------------------
// API
// ---------------------------------------------------------------------------

const customer = { auth: "customer" as const };

export const reviewsApi = {
  /** Public: approved reviews of a product plus the summary of all of them (`meta`). */
  async forProduct(slug: string, query: { sort?: ReviewSort; rating?: number | null; page?: number; perPage?: number } = {}, signal?: AbortSignal): Promise<{ items: PublicReview[]; meta: PaginationMeta; summary: ReviewSummary }> {
    const r = await api.paginated<PublicReview>(`/products/${encodeURIComponent(slug)}/reviews`, {
      signal,
      query: { sort: query.sort, rating: query.rating ?? undefined, page: query.page && query.page > 1 ? query.page : undefined, per_page: query.perPage },
    });
    return { items: r.items, meta: r.meta, summary: reviewSummaryFrom(r.meta as unknown as Partial<ReviewSummary>) };
  },

  eligible: (signal?: AbortSignal) => api.get<EligibleItem[]>("/reviews/eligible", { ...customer, signal }),
  /** All of the customer's reviews, newest first (not paginated). */
  mine: (signal?: AbortSignal) => api.get<MyReview[]>("/reviews", { ...customer, signal }),
  create: (orderItemId: number, payload: Record<string, unknown>) => api.post<MyReview>(`/order-items/${orderItemId}/review`, payload, customer),
  update: (id: string, payload: Record<string, unknown>) => api.put<MyReview>(`/reviews/${encodeURIComponent(id)}`, payload, customer),
  remove: (id: string) => api.delete<unknown>(`/reviews/${encodeURIComponent(id)}`, customer),
};
