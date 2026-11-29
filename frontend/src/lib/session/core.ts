/**
 * Session cookies and the same-origin API proxy: the pure rules (no Next.js imports, so they are unit tested).
 * Design: docs/FRONTEND_INTEGRATION.md §6 (FE-09).
 *
 * - The Bearer tokens live in httpOnly cookies set by the route handlers under /api/session; page JavaScript never sees them.
 * - The browser calls /api/proxy/<api path>; the proxy attaches the token for the audience the path belongs to:
 *   `admin/...` gets the staff token only, everything else the customer token only. The two never cross.
 * - A readable marker cookie per audience ("1", no secret in it) tells the client a session exists, so it can decide
 *   synchronously whether to send the guest cart token and whether to restore the profile on load.
 */

export type SessionAudience = "customer" | "staff";

/** httpOnly cookie holding the Bearer token. */
export const TOKEN_COOKIE: Record<SessionAudience, string> = {
  customer: "bd_customer_token",
  staff: "bd_staff_token",
};

/** Readable marker cookie ("1"): a session exists. Not a credential. */
export const MARKER_COOKIE: Record<SessionAudience, string> = {
  customer: "bd_customer_session",
  staff: "bd_staff_session",
};

/** Same-origin path the browser calls instead of the API. */
export const PROXY_PREFIX = "/api/proxy";
/** Route handlers that sign in and out (they set and clear the cookies). */
export const SESSION_PREFIX = "/api/session";

/** Which token an API path may carry. Path is relative to the API base, without a leading slash ("admin/orders"). */
export function audienceForPath(path: string): SessionAudience {
  return path === "admin" || path.startsWith("admin/") ? "staff" : "customer";
}

/**
 * API paths the proxy refuses: the ones that return a token in their body (it would reach page JavaScript) and the
 * logouts (they must go through /api/session so the cookie is cleared too).
 */
const BLOCKED_PATHS = new Set(["auth/verify-otp", "auth/logout", "admin/auth/login", "admin/auth/logout"]);

export function isBlockedPath(path: string): boolean {
  return BLOCKED_PATHS.has(path.replace(/\/+$/, "").toLowerCase());
}

/**
 * Builds the upstream URL from the catch-all segments, or returns null when they are unsafe.
 * Only ever the configured API base: no absolute URLs, no traversal, no encoded separators.
 */
export function resolveUpstreamUrl(apiBase: string, segments: readonly string[], search: string): URL | null {
  if (segments.length === 0) return null;
  for (const segment of segments) {
    if (segment === "" || segment === "." || segment === "..") return null;
    // Segments arrive decoded: a "/" or "\" here was %2F / %5C in the request; ":" would allow "http:" tricks; no control characters.
    if (/[/\\:@]/.test(segment) || /[\u0000-\u001f\u007f]/.test(segment)) return null;
  }
  let base: URL;
  try {
    base = new URL(apiBase.replace(/\/+$/, "") + "/");
  } catch {
    return null;
  }
  const query = search && search !== "?" ? (search.startsWith("?") ? search : `?${search}`) : "";
  const target = new URL(segments.map(encodeURIComponent).join("/") + query, base);
  if (target.origin !== base.origin || !target.pathname.startsWith(base.pathname)) return null;
  return target;
}

/** Request headers the proxy forwards. Everything else (Cookie, Authorization, Host, Origin ...) is dropped. */
const FORWARD_REQUEST_HEADERS = ["accept", "accept-language", "content-type", "content-length", "idempotency-key", "x-guest-token", "x-request-id"];

/** Response headers the proxy returns. Set-Cookie and hop-by-hop or encoding headers are dropped. */
const FORWARD_RESPONSE_HEADERS = [
  "content-type",
  "content-disposition",
  "cache-control",
  "retry-after",
  "x-request-id",
  "x-ratelimit-limit",
  "x-ratelimit-remaining",
  "x-ratelimit-reset",
  "etag",
  "last-modified",
  "location",
];

interface HeaderSource {
  get(name: string): string | null;
}

/** True for an IPv4 or IPv6 literal (no ports, no names): the only thing we ever put in X-Forwarded-For. */
function isIpLiteral(value: string): boolean {
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(value)) return value.split(".").every((part) => Number(part) <= 255);
  return value.includes(":") && /^[0-9a-fA-F:.]+$/.test(value) && value.length <= 45;
}

/**
 * The visitor's address as seen by the reverse proxy in front of Next. `hops` is how many trusted proxies sit in
 * front of this server (TRUSTED_PROXY_HOPS, default 1): each appends the address it received the request from, so
 * the real client is the entry `hops` from the END of X-Forwarded-For. Anything the client put before that is
 * ignored, which is what stops a visitor from choosing their own rate-limit bucket. Falls back to X-Real-IP, then
 * null (no proxy in front, e.g. local development: the API then sees this server's address).
 */
export function clientIpFrom(incoming: HeaderSource, hops = 1): string | null {
  const entries = (incoming.get("x-forwarded-for") ?? "").split(",").map((part) => part.trim()).filter(Boolean);
  if (hops <= 0) return null;
  const candidate = entries.length >= hops ? entries[entries.length - hops] : (incoming.get("x-real-ip") ?? "").trim();
  return candidate && isIpLiteral(candidate) ? candidate : null;
}

/**
 * `clientIp` becomes X-Forwarded-For (the API trusts it only from this server's address, TRUSTED_PROXIES). The
 * internal secret header is never copied from the browser: it is not in the allow-list and is deleted here anyway.
 */
export function upstreamRequestHeaders(incoming: HeaderSource, token: string | null, clientIp: string | null = null): Headers {
  const headers = new Headers();
  for (const name of FORWARD_REQUEST_HEADERS) {
    const value = incoming.get(name);
    if (value !== null) headers.set(name, value);
  }
  if (!headers.has("accept")) headers.set("accept", "application/json");
  headers.delete("x-internal-secret");
  headers.delete("x-forwarded-for");
  if (clientIp) headers.set("x-forwarded-for", clientIp);
  if (token) headers.set("authorization", `Bearer ${token}`);
  return headers;
}

export function proxyResponseHeaders(upstream: HeaderSource, authenticated: boolean): Headers {
  const headers = new Headers();
  for (const name of FORWARD_RESPONSE_HEADERS) {
    const value = upstream.get(name);
    if (value !== null) headers.set(name, value);
  }
  // An answer made with somebody's token must never be cached by a shared cache.
  if (authenticated) headers.set("cache-control", "private, no-store");
  return headers;
}

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

/**
 * CSRF check for cookie-authenticated requests. Safe methods pass. Anything else must come from this origin:
 * `Sec-Fetch-Site: same-origin` when the browser sends it (all current browsers), else an `Origin` whose host is ours.
 * A request with neither is refused: browsers send at least one on a cross-origin write, and nothing but our own pages
 * is meant to call these routes.
 */
export function isSameOriginRequest(input: { method: string; secFetchSite: string | null; origin: string | null; host: string | null }): boolean {
  if (SAFE_METHODS.has(input.method.toUpperCase())) return true;
  if (input.secFetchSite) return input.secFetchSite === "same-origin";
  if (!input.origin || !input.host || input.origin === "null") return false;
  try {
    return new URL(input.origin).host.toLowerCase() === input.host.toLowerCase();
  } catch {
    return false;
  }
}

export interface CookieOptions {
  httpOnly: boolean;
  secure: boolean;
  sameSite: "lax";
  path: "/";
  expires?: Date;
}

/** Cookie attributes. `expires` comes from the token's `expires_at`; without one the cookie lasts the browser session. */
export function sessionCookieOptions(kind: "token" | "marker", expiresAt: string | null | undefined, production: boolean): CookieOptions {
  const expires = expiresAt ? new Date(expiresAt) : undefined;
  return {
    httpOnly: kind === "token",
    secure: production,
    sameSite: "lax",
    path: "/",
    ...(expires && !Number.isNaN(expires.getTime()) ? { expires } : {}),
  };
}

/** Removes the token fields from a login answer before it goes to the browser. */
export function withoutToken<T extends Record<string, unknown>>(data: T): Omit<T, "token" | "token_type"> {
  const { token: _t, token_type: _tt, ...rest } = data;
  return rest;
}

/** Envelope for errors the proxy or a session handler produces itself (docs/API_CONTRACT.md §2). */
export function errorEnvelope(code: string, message: string) {
  return { success: false, message, code };
}
