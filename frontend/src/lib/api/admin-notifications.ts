/**
 * Admin notifications: SMS templates and the delivery log. Endpoints: docs/API_CONTRACT.md §5.18.
 */

import { api, type Paginated } from "./client";

export interface NotificationTemplate {
  id: number;
  event: string;
  channel: string;
  body_en: string;
  body_bn: string;
  is_active: boolean;
  placeholders: string[];
  updated_at: string;
}

export type NotificationLogStatus = "queued" | "sent" | "failed";

export interface NotificationLog {
  id: number;
  channel: string;
  event: string;
  recipient: string;
  locale: string;
  body: string;
  status: NotificationLogStatus;
  /** The SMS driver that handled the message (null while queued). */
  driver?: string | null;
  provider_message_id: string | null;
  cost: unknown;
  error: string | null;
  sent_at: string | null;
  created_at: string;
}

export interface NotificationLogQuery {
  status?: string;
  event?: string;
  recipient?: string;
  page?: number;
  perPage?: number;
}

export const NOTIFICATION_EVENT_LABEL: Record<string, string> = {
  "order.placed": "Order placed",
  "order.confirmed": "Order confirmed",
  "order.cancelled": "Order cancelled",
  "shipment.dispatched": "Shipment dispatched",
  "shipment.out_for_delivery": "Out for delivery",
  "shipment.delivered": "Shipment delivered",
  "shipment.returned": "Shipment returned",
};

export const notificationEventLabel = (event: string): string => NOTIFICATION_EVENT_LABEL[event] ?? event;

/** Placeholders written as `{name}` in a body. */
export function bodyPlaceholders(body: string): string[] {
  return Array.from(new Set(Array.from(body.matchAll(/\{([a-z_]+)\}/gi), (m) => m[1])));
}

/** Placeholders in `body` that the event does not allow (the API answers 422 for them). */
export const unknownPlaceholders = (body: string, allowed: string[]): string[] => bodyPlaceholders(body).filter((p) => !allowed.includes(p));

const staff = { auth: "staff" as const };

/** Only a failed row can be sent again (the API answers 409 NOTIFICATION_NOT_RESENDABLE otherwise). */
export const canResend = (log: Pick<NotificationLog, "status">): boolean => log.status === "failed";

export const adminNotifications = {
  /** Re-queues a failed message. 409 `NOTIFICATION_NOT_RESENDABLE` when it is not failed. */
  resend: (id: number) => api.post<NotificationLog>(`/admin/notification-logs/${id}/resend`, undefined, staff),

  templates: () => api.get<NotificationTemplate[]>("/admin/notification-templates", staff),

  updateTemplate: (id: number, patch: Partial<Pick<NotificationTemplate, "body_en" | "body_bn" | "is_active">>) =>
    api.patch<NotificationTemplate>(`/admin/notification-templates/${id}`, patch, staff),

  logs: (query: NotificationLogQuery = {}): Promise<Paginated<NotificationLog>> =>
    api.paginated<NotificationLog>("/admin/notification-logs", {
      ...staff,
      query: {
        status: query.status && query.status !== "all" ? query.status : undefined,
        event: query.event && query.event !== "all" ? query.event : undefined,
        recipient: query.recipient?.trim() || undefined,
        page: query.page && query.page > 1 ? query.page : undefined,
        per_page: query.perPage ?? 20,
      },
    }),
};
