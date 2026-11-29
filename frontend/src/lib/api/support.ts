/**
 * Support tickets and the contact form. Endpoints: docs/API_CONTRACT.md §5.42 (ENG-03). Staff side: admin-engagement.ts.
 * Ticket ids are ULIDs; the customer-facing reference is `ticket_number` ("TKT-7KQ2M9XD").
 */

import type { Language } from "@/types";
import { api, ApiError, type Paginated } from "./client";

export type TicketCategoryCode = "order" | "payment" | "delivery" | "return" | "product" | "other";
export type TicketStatus = "open" | "pending_customer" | "resolved" | "closed";
export type TicketPriority = "low" | "normal" | "high" | "urgent";

export const TICKET_CATEGORIES: { code: TicketCategoryCode; en: string; bn: string }[] = [
  { code: "order", en: "Order", bn: "অর্ডার" },
  { code: "payment", en: "Payment", bn: "পেমেন্ট" },
  { code: "delivery", en: "Delivery", bn: "ডেলিভারি" },
  { code: "return", en: "Return or refund", bn: "রিটার্ন বা রিফান্ড" },
  { code: "product", en: "Product", bn: "পণ্য" },
  { code: "other", en: "Something else", bn: "অন্য কিছু" },
];

export const TICKET_STATUSES: TicketStatus[] = ["open", "pending_customer", "resolved", "closed"];
export const TICKET_PRIORITIES: TicketPriority[] = ["low", "normal", "high", "urgent"];

export const TICKET_STATUS_LABEL: Record<TicketStatus, { en: string; bn: string }> = {
  open: { en: "Open", bn: "খোলা" },
  pending_customer: { en: "Waiting for customer", bn: "গ্রাহকের উত্তরের অপেক্ষায়" },
  resolved: { en: "Resolved", bn: "সমাধান হয়েছে" },
  closed: { en: "Closed", bn: "বন্ধ" },
};

/** What a customer sees: "pending_customer" means the store has answered and waits for them. */
export const CUSTOMER_STATUS_LABEL: Record<TicketStatus, { en: string; bn: string }> = {
  open: { en: "Open", bn: "খোলা" },
  pending_customer: { en: "Replied: your turn", bn: "উত্তর এসেছে" },
  resolved: { en: "Resolved", bn: "সমাধান হয়েছে" },
  closed: { en: "Closed", bn: "বন্ধ" },
};

export const PRIORITY_LABEL: Record<TicketPriority, { en: string; bn: string }> = {
  low: { en: "Low", bn: "কম" },
  normal: { en: "Normal", bn: "সাধারণ" },
  high: { en: "High", bn: "জরুরি" },
  urgent: { en: "Urgent", bn: "অতি জরুরি" },
};

export const pick = (label: { en: string; bn: string }, language: Language): string => (language === "bn" ? label.bn || label.en : label.en);

export interface TicketCategory {
  code: TicketCategoryCode;
  en: string;
  bn: string;
}

export interface Attachment {
  url: string;
  thumbnail_url: string | null;
}

export interface TicketMessage {
  id: number;
  from: "customer" | "support";
  body: string;
  attachments: Attachment[];
  created_at: string;
}

export interface Ticket {
  id: string;
  ticket_number: string;
  subject: string;
  category: TicketCategory;
  status: TicketStatus;
  order: { id: string; order_number: string } | null;
  last_message_at: string;
  closed_at: string | null;
  created_at: string;
  /** Only on the create response and on detail reads. */
  messages?: TicketMessage[];
}

export const isClosed = (t: Pick<Ticket, "status">): boolean => t.status === "closed";

export const MAX_ATTACHMENTS = 3;

export interface ContactForm {
  name: string;
  phone: string;
  category: TicketCategoryCode | "";
  subject: string;
  message: string;
  /** Optional order number ("ORD-..."): resolved to the order's id with the phone before sending. */
  orderNumber: string;
}

export const emptyContactForm = (defaults: { name?: string; phone?: string } = {}): ContactForm => ({
  name: defaults.name ?? "",
  phone: defaults.phone ?? "",
  category: "",
  subject: "",
  message: "",
  orderNumber: "",
});

const BD_MOBILE = /^(?:\+?88)?01[3-9]\d{8}$/;

export type ContactResult = { ok: true; payload: Record<string, unknown> } | { ok: false; errors: Record<string, string> };

/**
 * The create-ticket body. A signed-in customer's name and phone come from the account, so they are not required (nor sent)
 * from the form. `orderPublicId` is the order's id once the order number has been looked up.
 */
export function contactFormToPayload(form: ContactForm, opts: { signedIn: boolean; orderPublicId?: string | null; attachmentIds?: string[]; language?: Language }): ContactResult {
  const bn = opts.language === "bn";
  const errors: Record<string, string> = {};
  const subject = form.subject.trim();
  const message = form.message.trim();
  if (!opts.signedIn) {
    if (!form.name.trim()) errors.name = bn ? "আপনার নাম লিখুন।" : "Enter your name.";
    if (!BD_MOBILE.test(form.phone.trim().replace(/[\s-]/g, ""))) errors.phone = bn ? "সঠিক মোবাইল নম্বর দিন, যেমন 01712345678।" : "Enter a valid mobile number, e.g. 01712345678.";
  }
  if (!form.category) errors.category = bn ? "একটি বিষয় বেছে নিন।" : "Choose a topic.";
  if (subject.length < 3) errors.subject = bn ? "বিষয় অন্তত ৩ অক্ষরের হতে হবে।" : "The subject needs at least 3 characters.";
  if (subject.length > 200) errors.subject = bn ? "বিষয় ২০০ অক্ষরের বেশি হতে পারবে না।" : "The subject is longer than 200 characters.";
  if (message.length < 5) errors.message = bn ? "বার্তা অন্তত ৫ অক্ষরের হতে হবে।" : "The message needs at least 5 characters.";
  if (message.length > 5000) errors.message = bn ? "বার্তা ৫০০০ অক্ষরের বেশি হতে পারবে না।" : "The message is longer than 5000 characters.";
  if (Object.keys(errors).length > 0) return { ok: false, errors };
  const payload: Record<string, unknown> = { subject, category: form.category, message };
  if (!opts.signedIn) {
    payload.name = form.name.trim();
    payload.phone = form.phone.trim().replace(/[\s-]/g, "");
  }
  if (opts.orderPublicId) payload.order_public_id = opts.orderPublicId;
  if (opts.signedIn && opts.attachmentIds && opts.attachmentIds.length > 0) payload.attachments = opts.attachmentIds.slice(0, MAX_ATTACHMENTS);
  return { ok: true, payload };
}

export type SupportFailure = "ticket_closed" | "rate_limited" | "not_found" | "validation" | "other";

export function classifySupportError(e: unknown): SupportFailure {
  if (!(e instanceof ApiError)) return "other";
  if (e.code === "TICKET_CLOSED") return "ticket_closed";
  if (e.status === 429 || e.code === "RATE_LIMITED") return "rate_limited";
  if (e.status === 404 || e.code === "NOT_FOUND") return "not_found";
  if (e.code === "VALIDATION_FAILED") return "validation";
  return "other";
}

export function supportFailureText(kind: SupportFailure, language: Language): string | null {
  const bn = language === "bn";
  if (kind === "ticket_closed") return bn ? "টিকিটটি বন্ধ হয়ে গেছে। নতুন বার্তা পাঠাতে নতুন টিকিট খুলুন।" : "This ticket is closed. Open a new ticket to send another message.";
  if (kind === "rate_limited") return bn ? "অল্প সময়ে অনেক অনুরোধ হয়েছে। এক মিনিট পরে আবার চেষ্টা করুন।" : "Too many requests in a short time. Please wait a minute and try again.";
  if (kind === "not_found") return bn ? "এই নম্বর ও ফোন নম্বরে কোনো টিকিট পাওয়া যায়নি। দুটোই আবার দেখে নিন।" : "We could not find a ticket with that number and phone. Check both and try again.";
  return null;
}

const customer = { auth: "customer" as const };

export const supportApi = {
  /** Guest or customer. Throttled: 5 per minute. */
  create: (payload: Record<string, unknown>) => api.post<Ticket>("/support/tickets", payload, {}),
  /** No sign-in: ticket number + the phone it was opened with. */
  lookup: (number: string, phone: string, signal?: AbortSignal) => api.get<Ticket>("/support/tickets/lookup", { signal, query: { number: number.trim().toUpperCase(), phone: phone.trim() } }),
  list: (page = 1, perPage = 20, signal?: AbortSignal): Promise<Paginated<Ticket>> => api.paginated<Ticket>("/support/tickets", { ...customer, signal, query: { page: page > 1 ? page : undefined, per_page: perPage } }),
  get: (id: string, signal?: AbortSignal) => api.get<Ticket>(`/support/tickets/${encodeURIComponent(id)}`, { ...customer, signal }),
  reply: (id: string, message: string, attachmentIds: string[] = []) =>
    api.post<unknown>(`/support/tickets/${encodeURIComponent(id)}/messages`, { message: message.trim(), ...(attachmentIds.length > 0 ? { attachments: attachmentIds } : {}) }, customer),
  close: (id: string) => api.post<unknown>(`/support/tickets/${encodeURIComponent(id)}/close`, undefined, customer),
};
