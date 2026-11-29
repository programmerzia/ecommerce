/**
 * Server-only half of the session: the upstream API base, the one fetch to the Laravel API used by the proxy and the
 * session route handlers, and cookie writing. Never import this from a client component.
 */

import { NextResponse, type NextRequest } from "next/server";
import { API_SERVER_BASE_URL } from "@/lib/api/client";
import {
  MARKER_COOKIE,
  TOKEN_COOKIE,
  clientIpFrom,
  errorEnvelope,
  isSameOriginRequest,
  sessionCookieOptions,
  type SessionAudience,
} from "./core";

/**
 * Secure cookies in production. SESSION_COOKIE_SECURE=false turns it off for a production build served over plain
 * http on a host other than localhost (a LAN test box); never set it on a real deployment.
 */
const production = process.env.NODE_ENV === "production" && process.env.SESSION_COOKIE_SECURE !== "false";

/**
 * The visitor's address for X-Forwarded-For. TRUSTED_PROXY_HOPS = reverse proxies in front of this Next server
 * (default 1; 0 = none, nothing is forwarded and the API sees this server's own address).
 */
export function requestClientIp(request: NextRequest): string | null {
  const hops = Number.parseInt(process.env.TRUSTED_PROXY_HOPS ?? "1", 10);
  return clientIpFrom(request.headers, Number.isFinite(hops) && hops >= 0 ? hops : 1);
}

export function readToken(request: NextRequest, audience: SessionAudience): string | null {
  return request.cookies.get(TOKEN_COOKIE[audience])?.value || null;
}

export function hasSessionCookies(request: NextRequest, audience: SessionAudience): boolean {
  return request.cookies.has(TOKEN_COOKIE[audience]) || request.cookies.has(MARKER_COOKIE[audience]);
}

export function setSessionCookies(response: NextResponse, audience: SessionAudience, token: string, expiresAt: string | null | undefined): void {
  response.cookies.set(TOKEN_COOKIE[audience], token, sessionCookieOptions("token", expiresAt, production));
  response.cookies.set(MARKER_COOKIE[audience], "1", sessionCookieOptions("marker", expiresAt, production));
}

export function clearSessionCookies(response: NextResponse, audience: SessionAudience): void {
  for (const [name, kind] of [
    [TOKEN_COOKIE[audience], "token"],
    [MARKER_COOKIE[audience], "marker"],
  ] as const) {
    response.cookies.set(name, "", { ...sessionCookieOptions(kind, null, production), expires: new Date(0), maxAge: 0 });
  }
}

/** The CSRF gate for every cookie-authenticated handler. Returns the 403 to send, or null to carry on. */
export function rejectCrossSite(request: NextRequest): NextResponse | null {
  const ok = isSameOriginRequest({
    method: request.method,
    secFetchSite: request.headers.get("sec-fetch-site"),
    origin: request.headers.get("origin"),
    host: request.headers.get("x-forwarded-host") ?? request.headers.get("host"),
  });
  return ok ? null : NextResponse.json(errorEnvelope("CROSS_SITE_REQUEST", "This request must come from the store's own pages."), { status: 403 });
}

/** The one server-side fetch to the Laravel API for the proxy and session handlers. Throws only on a network failure. */
export function upstreamFetch(url: URL | string, init: RequestInit & { duplex?: "half" }): Promise<Response> {
  return fetch(url, { ...init, cache: "no-store", redirect: "manual" });
}

export function upstreamUrl(path: string): URL {
  return new URL(API_SERVER_BASE_URL + path);
}

export const networkErrorResponse = () =>
  NextResponse.json(errorEnvelope("NETWORK_ERROR", "Could not reach the server. Check your connection and try again."), { status: 502 });
