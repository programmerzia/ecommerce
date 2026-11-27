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

const TOKEN_KEYS: Record<TokenAudience, string> = {
  customer: "bd_ecom_token",
  staff: "bd_ecom_staff_token",
};

/**
 * Token storage. localStorage keeps the mockup-to-API migration simple;
 * moving the token into an httpOnly cookie behind Next route handlers is
 * task FE-09 (see docs/FRONTEND_INTEGRATION.md §6) and only this object changes.
 */
export const tokenStore = {
  get(audience: TokenAudience): string | null {
    if (typeof window === "undefined") return null;
    try {
      return window.localStorage.getItem(TOKEN_KEYS[audience]);
    } catch {
      return null;
    }
  },
  set(audience: TokenAudience, token: string): void {
    try {
      window.localStorage.setItem(TOKEN_KEYS[audience], token);
    } catch {
      // storage unavailable (private mode): the session lasts until reload
    }
  },
  clear(audience: TokenAudience): void {
    try {
      window.localStorage.removeItem(TOKEN_KEYS[audience]);
    } catch {
      // ignore
    }
  },
};

function currentLanguage(): Language {
  if (typeof window === "undefined") return "en";
  try {
    return window.localStorage.getItem("bd_ecom_locale") === "bn" ? "bn" : "en";
  } catch {
    return "en";
  }
}

export interface RequestOptions {
  /** Which token to send. Omit for public endpoints. */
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

export function newIdempotencyKey(): string {
  return crypto.randomUUID();
}

async function send(
  method: string,
  path: string,
  options: RequestOptions,
): Promise<{ data: unknown; meta?: PaginationMeta; payload: Record<string, unknown> }> {
  const url = new URL(API_BASE_URL + path);
  for (const [key, value] of Object.entries(options.query ?? {})) {
    if (value !== null && value !== undefined && value !== "") url.searchParams.set(key, String(value));
  }

  const headers: Record<string, string> = {
    Accept: "application/json",
    "Accept-Language": currentLanguage(),
  };
  if (options.body !== undefined && !options.formData) headers["Content-Type"] = "application/json";
  if (options.guestToken) headers["X-Guest-Token"] = options.guestToken;
  if (options.idempotencyKey) headers["Idempotency-Key"] = options.idempotencyKey;

  if (options.auth) {
    const token = tokenStore.get(options.auth);
    if (token) headers.Authorization = `Bearer ${token}`;
  }

  let response: Response;
  try {
    response = await fetch(url, {
      method,
      headers,
      body: options.formData ?? (options.body === undefined ? undefined : JSON.stringify(options.body)),
      signal: options.signal,
      ...(options.next ? { next: options.next } : {}),
    });
  } catch {
    throw new ApiError("NETWORK_ERROR", "Could not reach the server. Check your connection and try again.", 0);
  }

  const requestId = response.headers.get("X-Request-Id") ?? undefined;
  const payload = await response.json().catch(() => null);

  if (!response.ok || !payload?.success) {
    if (response.status === 401 && options.auth) tokenStore.clear(options.auth);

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
