/**
 * The signed-in customer's notification inbox. Endpoints: docs/API_CONTRACT.md §5.18b. Ids are ULIDs.
 * The list's `meta.unread_count` is the customer's total unread, whatever the filter.
 */

import type { Language } from "@/types";
import { api, type Paginated, type PaginationMeta } from "./client";

export interface InboxNotification {
  id: string;
  type: string;
  title_en: string;
  title_bn: string;
  body_en: string;
  body_bn: string;
  order_public_id: string | null;
  read_at: string | null;
  created_at: string;
}

export type InboxMeta = PaginationMeta & { unread_count: number };

export interface Inbox extends Paginated<InboxNotification> {
  meta: InboxMeta;
}

export const inboxTitle = (n: InboxNotification, language: Language): string => (language === "bn" && n.title_bn ? n.title_bn : n.title_en);
export const inboxBody = (n: InboxNotification, language: Language): string => (language === "bn" && n.body_bn ? n.body_bn : n.body_en);
export const isUnread = (n: Pick<InboxNotification, "read_at">): boolean => !n.read_at;

/** Where a click goes: the order the message is about, else nowhere. */
export const inboxHref = (n: Pick<InboxNotification, "order_public_id">): string | null => (n.order_public_id ? `/account/orders/${n.order_public_id}` : null);

/** The count to badge: "9+" past nine, nothing for zero. */
export function badgeText(unread: number): string {
  if (!Number.isFinite(unread) || unread <= 0) return "";
  return unread > 9 ? "9+" : String(Math.floor(unread));
}

/** Marks one row read in a loaded list and keeps the unread count in step (never below zero, and not twice for a row already read). */
export function applyRead(items: InboxNotification[], unread: number, id: string, now = new Date().toISOString()): { items: InboxNotification[]; unread: number } {
  const target = items.find((n) => n.id === id);
  if (!target || target.read_at) return { items, unread };
  return { items: items.map((n) => (n.id === id ? { ...n, read_at: now } : n)), unread: Math.max(0, unread - 1) };
}

export const applyReadAll = (items: InboxNotification[], now = new Date().toISOString()): InboxNotification[] => items.map((n) => (n.read_at ? n : { ...n, read_at: now }));

const customer = { auth: "customer" as const };

/** The bell and the inbox page tell each other about changes through this window event. */
export const INBOX_CHANGED_EVENT = "bd:inbox-changed";

export const inbox = {
  list: (query: { page?: number; perPage?: number; unread?: boolean } = {}, signal?: AbortSignal): Promise<Inbox> =>
    api
      .paginated<InboxNotification>("/notifications", {
        ...customer,
        signal,
        query: { page: query.page && query.page > 1 ? query.page : undefined, per_page: query.perPage, unread: query.unread ? 1 : undefined },
      })
      .then((r) => ({ items: r.items, meta: { ...r.meta, unread_count: Number((r.meta as Partial<InboxMeta>).unread_count ?? 0) } })),

  /** Just the badge number. */
  unreadCount: (signal?: AbortSignal): Promise<number> => inbox.list({ unread: true, perPage: 1 }, signal).then((r) => r.meta.unread_count),

  markRead: (id: string) => api.post<InboxNotification>(`/notifications/${id}/read`, undefined, customer),
  markAllRead: () => api.post<{ updated: number }>("/notifications/read-all", undefined, customer),
};
