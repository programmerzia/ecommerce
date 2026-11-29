/**
 * Admin: review moderation and support tickets. Endpoints: docs/API_CONTRACT.md §5.41 (reviews.view / reviews.moderate)
 * and §5.42 (support.view / support.reply). Review and ticket ids are ULIDs; staff ids are numbers.
 */

import { api, type Paginated, type PaginationMeta } from "./client";
import type { MyReview, ReviewProduct, ReviewStatus } from "./reviews";
import type { Attachment, TicketCategory, TicketPriority, TicketStatus } from "./support";

const staff = { auth: "staff" as const };

// ---------------------------------------------------------------------------
// Reviews
// ---------------------------------------------------------------------------

export type ReviewCounts = Record<ReviewStatus, number>;

export interface AdminReview extends Omit<MyReview, "order_item_id" | "product"> {
  product: ReviewProduct;
  customer: { id: string | number; name: string };
  moderated_by: { id: number; name: string } | null;
  moderated_at: string | null;
  /** Present when the API links the order line; the drawer shows the order link only then. */
  order_item_id?: number;
  order?: { id: string; order_number: string } | null;
}

export interface AdminReviewQuery {
  status?: string;
  rating?: string;
  product?: string;
  q?: string;
  page?: number;
  perPage?: number;
}

export type ReviewAction = "approve" | "reject" | "hide";

export const EMPTY_REVIEW_COUNTS: ReviewCounts = { pending: 0, approved: 0, rejected: 0, hidden: 0 };

/** Which moderation actions apply to a review in this state: all but the state it already has (a pending one can be approved, rejected or hidden). */
export function moderationActionsFor(status: ReviewStatus): ReviewAction[] {
  const target: Record<ReviewAction, ReviewStatus> = { approve: "approved", reject: "rejected", hide: "hidden" };
  return (["approve", "reject", "hide"] as ReviewAction[]).filter((a) => target[a] !== status);
}

export interface ReplyForm {
  reply_en: string;
  reply_bn: string;
}

/** The reply body: trimmed, and at least one language is required. Null when both are blank. */
export function replyPayload(form: ReplyForm): { reply_en?: string; reply_bn?: string } | null {
  const en = form.reply_en.trim();
  const bn = form.reply_bn.trim();
  if (!en && !bn) return null;
  return { ...(en ? { reply_en: en } : {}), ...(bn ? { reply_bn: bn } : {}) };
}

export const adminReviews = {
  async list(query: AdminReviewQuery = {}, signal?: AbortSignal): Promise<Paginated<AdminReview> & { counts: ReviewCounts }> {
    const r = await api.paginated<AdminReview>("/admin/reviews", {
      ...staff,
      signal,
      query: { status: query.status, rating: query.rating, product: query.product, q: query.q, page: query.page && query.page > 1 ? query.page : undefined, per_page: query.perPage },
    });
    const counts = (r.meta as PaginationMeta & { counts?: Partial<ReviewCounts> }).counts;
    return { ...r, counts: { ...EMPTY_REVIEW_COUNTS, ...(counts ?? {}) } };
  },
  act: (id: string, action: ReviewAction) => api.post<AdminReview>(`/admin/reviews/${encodeURIComponent(id)}/${action}`, undefined, staff),
  reply: (id: string, body: { reply_en?: string; reply_bn?: string }) => api.post<AdminReview>(`/admin/reviews/${encodeURIComponent(id)}/reply`, body, staff),
  bulk: (ids: string[], action: ReviewAction) => api.post<{ updated: number }>("/admin/reviews/bulk", { ids, action }, staff),
};

// ---------------------------------------------------------------------------
// Support
// ---------------------------------------------------------------------------

export type TicketCounts = Record<TicketStatus, number>;
export const EMPTY_TICKET_COUNTS: TicketCounts = { open: 0, pending_customer: 0, resolved: 0, closed: 0 };

export interface AdminTicketMessage {
  id: number;
  author_type: "customer" | "staff";
  author_id: number | string | null;
  author_name: string | null;
  is_internal: boolean;
  body: string;
  attachments: Attachment[];
  created_at: string;
}

export interface AdminTicket {
  id: string;
  ticket_number: string;
  subject: string;
  category: TicketCategory;
  status: TicketStatus;
  priority: TicketPriority;
  customer: { id: string | number | null; name: string; phone: string; is_guest: boolean };
  order: { id: string; order_number: string } | null;
  assigned_to: { id: number; name: string } | null;
  last_message_at: string;
  closed_at: string | null;
  created_at: string;
  messages?: AdminTicketMessage[];
}

export interface AdminTicketQuery {
  status?: string;
  category?: string;
  /** staff id, or "none" */
  assignee?: string;
  priority?: string;
  q?: string;
  page?: number;
  perPage?: number;
}

/** How a message is drawn in the conversation: three distinct looks. */
export type MessageKind = "customer" | "staff" | "internal";
export const messageKind = (m: Pick<AdminTicketMessage, "author_type" | "is_internal">): MessageKind => (m.is_internal ? "internal" : m.author_type === "customer" ? "customer" : "staff");

/** The tickets still needing staff attention (what the nav badge counts). */
export const openTicketCount = (counts: Partial<TicketCounts>): number => Number(counts.open ?? 0);

export const adminSupport = {
  async list(query: AdminTicketQuery = {}, signal?: AbortSignal): Promise<Paginated<AdminTicket> & { counts: TicketCounts }> {
    const r = await api.paginated<AdminTicket>("/admin/support/tickets", {
      ...staff,
      signal,
      query: { status: query.status, category: query.category, assignee: query.assignee, q: query.q, page: query.page && query.page > 1 ? query.page : undefined, per_page: query.perPage },
    });
    const counts = (r.meta as PaginationMeta & { counts?: Partial<TicketCounts> }).counts;
    return { ...r, counts: { ...EMPTY_TICKET_COUNTS, ...(counts ?? {}) } };
  },
  get: (id: string, signal?: AbortSignal) => api.get<AdminTicket>(`/admin/support/tickets/${encodeURIComponent(id)}`, { ...staff, signal }),
  reply: (id: string, body: string) => api.post<AdminTicket>(`/admin/support/tickets/${encodeURIComponent(id)}/reply`, { body: body.trim() }, staff),
  note: (id: string, body: string) => api.post<AdminTicket>(`/admin/support/tickets/${encodeURIComponent(id)}/note`, { body: body.trim() }, staff),
  update: (id: string, changes: { assigned_to?: number | null; status?: TicketStatus; priority?: TicketPriority }) => api.patch<AdminTicket>(`/admin/support/tickets/${encodeURIComponent(id)}`, changes, staff),
};
