/**
 * The only place in the frontend that talks HTTP to the Laravel API.
 *
 * Contract: docs/API_CONTRACT.md. Every response is an envelope:
 *   success -> { success: true,  message, data, meta? }
 *   failure -> { success: false, message, code, errors? }
 *
 * `api.get/post/...` return `data` directly and throw `ApiError` on failure,
 * so callers never inspect `success` themselves.
 */

import type { Language } from "@/types";

/**
 * Where the API lives. In development a missing value falls back to the default `php artisan serve` address;
 * a production build refuses to guess, because a storefront pointing at the wrong API is worse than a failed build.
 */
function resolveApiBaseUrl(): string {
  const configured = process.env.NEXT_PUBLIC_API_URL?.trim();
  if (configured) return configured.replace(/\/$/, "");
  if (process.env.NODE_ENV === "production") {
    throw new Error("NEXT_PUBLIC_API_URL is not set. Set it to the API base URL, e.g. https://api.example.com/api/v1 (see frontend/.env.example).");
  }
  return "http://localhost:8000/api/v1";
}

export const API_BASE_URL = resolveApiBaseUrl();

export interface PaginationMeta {
  current_page: number;
  per_page: number;
  total: number;
  last_page: number;
}

export interface Paginated<T> {
  items: T[];
  meta: PaginationMeta;
}

export class ApiError extends Error {
  constructor(
    /** Stable machine-readable code, e.g. OTP_INVALID. Branch on this, never on `message`. */
    public readonly code: string,
    message: string,
    public readonly status: number,
    /** Field errors for VALIDATION_FAILED ({ phone: ["..."] }), or extra detail for business errors. */
    public readonly errors?: Record<string, unknown>,
    /** Quote this to support: it identifies the exact request in the server logs. */
    public readonly requestId?: string,
  ) {
    super(message);
    this.name = "ApiError";
  }

  /** First validation message for a field, for showing under an input. */
  fieldError(field: string): string | undefined {
    const value = this.errors?.[field];
    return Array.isArray(value) ? String(value[0]) : undefined;
  }
}

type TokenAudience = "customer" | "staff";

/**
 * Where the server talks to the API: `API_URL` (server-only, e.g. an internal address) or else the public base.
 * Server Components, the proxy and the session handlers use it; the browser never does.
 */
export const API_SERVER_BASE_URL = (process.env.API_URL?.trim() || API_BASE_URL).replace(/\/$/, "");

/**
 * The browser calls the API through the same-origin proxy (app/api/proxy), which attaches the Bearer token from an
 * httpOnly cookie: page JavaScript never holds a token (FE-09, docs/FRONTEND_INTEGRATION.md §6).
 * Must match PROXY_PREFIX / SESSION_PREFIX in lib/session/core.ts.
 */
const BROWSER_PROXY_BASE = "/api/proxy";
const BROWSER_SESSION_BASE = "/api/session";

/** Readable marker cookies set next to the httpOnly token cookies. They say a session exists; they are not credentials. */
const SESSION_MARKERS: Record<TokenAudience, string> = {
  customer: "bd_customer_session",
  staff: "bd_staff_session",
};

/** Where tokens were kept before FE-09. Deleted on load: the old token is dropped and the user signs in again. */
const LEGACY_TOKEN_KEYS = ["bd_ecom_token", "bd_ecom_staff_token"];

if (typeof window !== "undefined") {
  try {
    for (const key of LEGACY_TOKEN_KEYS) window.localStorage.removeItem(key);
  } catch {
    // storage unavailable: nothing to migrate
  }
}

/** Whether a sign-in cookie exists for the audience (browser only; false on the server). The proxy clears it on a 401. */
export function hasSession(audience: TokenAudience): boolean {
  if (typeof document === "undefined") return false;
  return document.cookie.split(";").some((part) => part.trim() === `${SESSION_MARKERS[audience]}=1`);
}

function currentLanguage(): Language {
  if (typeof window === "undefined") return "en";
  try {
    return window.localStorage.getItem("bd_ecom_locale") === "bn" ? "bn" : "en";
  } catch {
    return "en";
  }
}

export interface RequestOptions {
  /**
   * The endpoint needs a signed-in user. In the browser the proxy attaches the session by path (`/admin/*` staff,
   * everything else customer), so this is documentation there; on the server use `serverApi` (lib/api/server.ts).
   */
  auth?: TokenAudience;
  query?: Record<string, string | number | boolean | null | undefined>;
  body?: unknown;
  /**
   * Required by the API on requests that create orders, payments or refunds.
   * Generate ONE key per user action with `newIdempotencyKey()` and reuse it
   * for every retry of that same action.
   */
  idempotencyKey?: string;
  signal?: AbortSignal;
  /** Multipart body (file uploads). Replaces `body`; the browser sets the Content-Type with its boundary. */
  formData?: FormData;
  /** Sent as `X-Guest-Token`: the cart key of a shopper who is not signed in (docs/API_CONTRACT.md §1). */
  guestToken?: string;
  /** Passed to fetch for Server Components, e.g. { revalidate: 300 }. */
  next?: { revalidate?: number | false; tags?: string[] };
}

/** A UUID v4. `crypto.randomUUID` exists only on HTTPS and localhost, so plain-http hosts fall back to `getRandomValues`. */
export function newIdempotencyKey(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") return crypto.randomUUID();
  const bytes = new Uint8Array(16);
  if (typeof crypto !== "undefined" && typeof crypto.getRandomValues === "function") crypto.getRandomValues(bytes);
  else for (let i = 0; i < 16; i++) bytes[i] = Math.floor(Math.random() * 256);
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

function buildUrl(base: string, path: string, query: RequestOptions["query"]): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value !== null && value !== undefined && value !== "") params.set(key, String(value));
  }
  const search = params.toString();
  return base + path + (search ? `?${search}` : "");
}

/** Browser: the same-origin proxy. Server: the API itself (public calls, or `serverApi` with the cookie's token). */
const requestBase = () => (typeof window === "undefined" ? API_SERVER_BASE_URL : BROWSER_PROXY_BASE);

async function sendTo(
  url: string,
  method: string,
  options: RequestOptions,
  bearer?: string | null,
): Promise<{ data: unknown; meta?: PaginationMeta; payload: Record<string, unknown> }> {
  const headers: Record<string, string> = {
    Accept: "application/json",
    "Accept-Language": currentLanguage(),
  };
  if (options.body !== undefined && !options.formData) headers["Content-Type"] = "application/json";
  if (options.guestToken) headers["X-Guest-Token"] = options.guestToken;
  if (options.idempotencyKey) headers["Idempotency-Key"] = options.idempotencyKey;
  if (bearer) headers.Authorization = `Bearer ${bearer}`;
  // Server-side rendering calls (cached, shared, not one visitor's) prove who they are with a shared secret and use
  // the API's separate server-side rate limit. Server-only env: the browser never has it, and the proxy strips it.
  else if (typeof window === "undefined" && process.env.INTERNAL_API_SECRET) headers["X-Internal-Secret"] = process.env.INTERNAL_API_SECRET;

  let response: Response;
  try {
    response = await fetch(url, {
      method,
      headers,
      body: options.formData ?? (options.body === undefined ? undefined : JSON.stringify(options.body)),
      signal: options.signal,
      // Same-origin calls carry the session cookies; nothing is sent to other origins.
      ...(typeof window !== "undefined" ? { credentials: "same-origin" as const } : {}),
      ...(options.next ? { next: options.next } : {}),
      ...(bearer ? { cache: "no-store" as const } : {}),
    });
  } catch {
    throw new ApiError("NETWORK_ERROR", "Could not reach the server. Check your connection and try again.", 0);
  }

  const requestId = response.headers.get("X-Request-Id") ?? undefined;
  const payload = await response.json().catch(() => null);

  if (!response.ok || !payload?.success) {
    // A 401 for a signed-in call: the proxy has already cleared the stale cookies.
    throw new ApiError(
      payload?.code ?? "SERVER_ERROR",
      payload?.message ?? "Something went wrong. Please try again.",
      response.status,
      payload?.errors,
      requestId,
    );
  }

  return { data: payload.data, meta: payload.meta, payload };
}

const send = (method: string, path: string, options: RequestOptions) => sendTo(buildUrl(requestBase(), path, options.query), method, options);

/**
 * Server-side call with an explicit Bearer token, straight to the API. Only for `serverApi` (lib/api/server.ts),
 * which reads the token from the httpOnly cookie. Never call this from browser code.
 */
export function sendWithBearer(method: string, path: string, options: RequestOptions, bearer: string | null) {
  if (typeof window !== "undefined") throw new Error("sendWithBearer is server-only");
  return sendTo(buildUrl(API_SERVER_BASE_URL, path, options.query), method, options, bearer);
}

/** Sign-in and sign-out: the Next route handlers under /api/session that set and clear the httpOnly cookies. */
export async function sessionPost<T>(path: string, body?: unknown, options: RequestOptions = {}): Promise<T> {
  return (await sendTo(BROWSER_SESSION_BASE + path, "POST", { ...options, body })).data as T;
}

/**
 * Downloads a file (a CSV export, say) from an API path with the staff session and returns it as a Blob plus the
 * file name the server suggested (Content-Disposition), or `fallbackName`. Browser only: it goes through the same-origin
 * proxy like every other call. Failures throw `ApiError`, the same as `api.get`.
 */
export async function download(
  path: string,
  options: Pick<RequestOptions, "query" | "signal" | "auth"> & { fallbackName?: string } = {},
): Promise<{ blob: Blob; filename: string }> {
  if (typeof window === "undefined") throw new Error("download is browser-only");
  let response: Response;
  try {
    response = await fetch(buildUrl(BROWSER_PROXY_BASE, path, options.query), {
      method: "GET",
      headers: { Accept: "text/csv, application/octet-stream, application/json", "Accept-Language": currentLanguage() },
      credentials: "same-origin",
      signal: options.signal,
      cache: "no-store",
    });
  } catch {
    throw new ApiError("NETWORK_ERROR", "Could not reach the server. Check your connection and try again.", 0);
  }
  if (!response.ok) {
    const payload = await response.json().catch(() => null);
    throw new ApiError(payload?.code ?? "SERVER_ERROR", payload?.message ?? "The download failed. Please try again.", response.status, payload?.errors, response.headers.get("X-Request-Id") ?? undefined);
  }
  const disposition = response.headers.get("Content-Disposition") ?? "";
  const match = /filename\*?=(?:UTF-8'')?"?([^";]+)"?/i.exec(disposition);
  return { blob: await response.blob(), filename: match ? decodeURIComponent(match[1]) : options.fallbackName ?? "export.csv" };
}

/** Saves a Blob through a temporary link (browser only). */
export function saveBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const api = {
  get: async <T>(path: string, options: RequestOptions = {}): Promise<T> => (await send("GET", path, options)).data as T,
  post: async <T>(path: string, body?: unknown, options: RequestOptions = {}): Promise<T> =>
    (await send("POST", path, { ...options, body })).data as T,
  put: async <T>(path: string, body?: unknown, options: RequestOptions = {}): Promise<T> =>
    (await send("PUT", path, { ...options, body })).data as T,
  patch: async <T>(path: string, body?: unknown, options: RequestOptions = {}): Promise<T> =>
    (await send("PATCH", path, { ...options, body })).data as T,
  delete: async <T>(path: string, options: RequestOptions = {}): Promise<T> => (await send("DELETE", path, options)).data as T,

  /** For list endpoints that return `meta` pagination. */
  paginated: async <T>(path: string, options: RequestOptions = {}): Promise<Paginated<T>> => {
    const { data, meta } = await send("GET", path, options);
    return { items: data as T[], meta: meta as PaginationMeta };
  },

  /**
   * Like `paginated`, but also returns the envelope's top-level extras (the product
   * list's `facets`, for example). `extra` is everything except success/message/data/meta.
   */
  paginatedWithExtra: async <T, E extends object>(path: string, options: RequestOptions = {}): Promise<Paginated<T> & { extra: E }> => {
    const { data, meta, payload } = await send("GET", path, options);
    const { success: _s, message: _m, data: _d, meta: _meta, ...extra } = payload;
    return { items: data as T[], meta: meta as PaginationMeta, extra: extra as E };
  },
};
