/**
 * One way to turn a failure into something a person can read (FE-18).
 *
 * Expected failures (validation, 404, rate limits) carry a message the API already wrote in the
 * user's language. Unexpected ones (network, 5xx, anything without a known code) get a generic
 * line plus the `request_id`, which support finds in the server logs.
 *
 * Server Components cannot throw an ApiError to a client error boundary and keep it: in production
 * Next replaces the message and drops custom fields. They catch with `settle()` and pass the
 * `SerializedApiError` down as a prop to `<ErrorState>`.
 */

import type { Language } from "@/types";
import { ApiError } from "./client";

export interface SerializedApiError {
  code: string;
  message: string;
  status: number;
  requestId?: string;
}

export type Settled<T> = { ok: true; data: T } | { ok: false; error: SerializedApiError };

export function serializeError(e: unknown): SerializedApiError {
  if (e instanceof ApiError) return { code: e.code, message: e.message, status: e.status, requestId: e.requestId };
  return { code: "UNEXPECTED", message: e instanceof Error ? e.message : "Unexpected error", status: 0 };
}

/** Await a promise and return its value or the serialised error. Never throws. */
export async function settle<T>(promise: Promise<T>): Promise<Settled<T>> {
  try {
    return { ok: true, data: await promise };
  } catch (e) {
    return { ok: false, error: serializeError(e) };
  }
}

export const isNotFound = (error: SerializedApiError): boolean => error.status === 404 || error.code === "NOT_FOUND";

/** Codes the API raises on purpose: the message is meant for the shopper and no request id is needed. */
const EXPECTED_STATUSES = new Set([400, 401, 403, 404, 409, 410, 422, 429]);

export interface ErrorView {
  title: string;
  message: string;
  requestId?: string;
  unexpected: boolean;
  /** Offering "try again" makes sense (transient or unexpected), as opposed to "this will never work". */
  retryable: boolean;
}

const COPY = {
  network: {
    en: { title: "Cannot reach the store", message: "Check your connection and try again." },
    bn: { title: "সার্ভারে সংযোগ করা যাচ্ছে না", message: "আপনার ইন্টারনেট সংযোগ দেখে আবার চেষ্টা করুন।" },
  },
  unexpected: {
    en: { title: "Something went wrong", message: "We could not load this right now. Please try again in a moment." },
    bn: { title: "কিছু একটা ভুল হয়েছে", message: "এখন এটি লোড করা যাচ্ছে না। একটু পরে আবার চেষ্টা করুন।" },
  },
} as const;

export function describeError(error: SerializedApiError | unknown, language: Language = "en"): ErrorView {
  const e: SerializedApiError =
    error && typeof error === "object" && "code" in error && "status" in error ? (error as SerializedApiError) : serializeError(error);

  if (e.code === "NETWORK_ERROR") {
    return { ...COPY.network[language], requestId: e.requestId, unexpected: true, retryable: true };
  }
  if (EXPECTED_STATUSES.has(e.status) && e.code !== "SERVER_ERROR") {
    return { title: language === "bn" ? "অনুরোধ সম্পন্ন করা যায়নি" : "Request could not be completed", message: e.message, requestId: e.requestId, unexpected: false, retryable: e.status === 429 };
  }
  return { ...COPY.unexpected[language], requestId: e.requestId, unexpected: true, retryable: true };
}
