/**
 * Sign-in and sign-out route handlers (app/api/session/*). Sign-in calls the API, puts the token in an httpOnly cookie
 * and returns the API envelope without the token; sign-out revokes the token upstream and clears the cookies.
 */

import { NextResponse, type NextRequest } from "next/server";
import { errorEnvelope, withoutToken, type SessionAudience } from "./core";
import {
  clearSessionCookies,
  networkErrorResponse,
  readToken,
  rejectCrossSite,
  requestClientIp,
  setSessionCookies,
  upstreamFetch,
  upstreamUrl,
} from "./server";

function forwardedHeaders(request: NextRequest, token?: string | null): Headers {
  const headers = new Headers({ Accept: "application/json", "Content-Type": "application/json" });
  const language = request.headers.get("accept-language");
  if (language) headers.set("Accept-Language", language);
  const clientIp = requestClientIp(request);
  if (clientIp) headers.set("X-Forwarded-For", clientIp);
  if (token) headers.set("Authorization", `Bearer ${token}`);
  return headers;
}

/** The answer of a failed upstream call, unchanged (status, envelope, Retry-After). */
async function passThrough(upstream: Response): Promise<NextResponse> {
  const headers = new Headers({ "Content-Type": upstream.headers.get("content-type") ?? "application/json" });
  for (const name of ["retry-after", "x-request-id"]) {
    const value = upstream.headers.get(name);
    if (value) headers.set(name, value);
  }
  return new NextResponse(await upstream.text(), { status: upstream.status, headers });
}

export function signInHandler(audience: SessionAudience, apiPath: string, pick: (body: Record<string, unknown>) => Record<string, unknown>) {
  return async function POST(request: NextRequest): Promise<Response> {
    const crossSite = rejectCrossSite(request);
    if (crossSite) return crossSite;

    const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
    if (!body || typeof body !== "object") {
      return NextResponse.json(errorEnvelope("VALIDATION_FAILED", "The request body must be JSON."), { status: 422 });
    }

    let upstream: Response;
    try {
      upstream = await upstreamFetch(upstreamUrl(apiPath), { method: "POST", headers: forwardedHeaders(request), body: JSON.stringify(pick(body)) });
    } catch {
      return networkErrorResponse();
    }
    if (!upstream.ok) return passThrough(upstream);

    const payload = (await upstream.json().catch(() => null)) as { success?: boolean; message?: string; data?: Record<string, unknown> } | null;
    const token = payload?.data?.token;
    if (!payload?.success || typeof token !== "string") {
      return NextResponse.json(errorEnvelope("SERVER_ERROR", "Something went wrong. Please try again."), { status: 502 });
    }

    const response = NextResponse.json({ ...payload, data: withoutToken(payload.data!) }, { headers: { "Cache-Control": "no-store" } });
    // A sign-in replaces the session of this audience only; the other audience's cookie is untouched.
    setSessionCookies(response, audience, token, typeof payload.data!.expires_at === "string" ? payload.data!.expires_at : null);
    return response;
  };
}

export function signOutHandler(audience: SessionAudience, apiPath: string) {
  return async function POST(request: NextRequest): Promise<Response> {
    const crossSite = rejectCrossSite(request);
    if (crossSite) return crossSite;

    const token = readToken(request, audience);
    if (token) {
      try {
        await upstreamFetch(upstreamUrl(apiPath), { method: "POST", headers: forwardedHeaders(request, token) });
      } catch {
        // API unreachable: the cookie is cleared anyway and the token expires on its own
      }
    }
    const response = NextResponse.json({ success: true, message: "Signed out.", data: null }, { headers: { "Cache-Control": "no-store" } });
    clearSessionCookies(response, audience);
    return response;
  };
}

/** Keeps only the named fields of the browser's body: the handler decides what reaches the API (device_name, for one). */
export const fields =
  (names: string[], fixed: Record<string, unknown>) =>
  (body: Record<string, unknown>): Record<string, unknown> => {
    const picked: Record<string, unknown> = {};
    for (const name of names) if (body[name] !== undefined) picked[name] = body[name];
    return { ...picked, ...fixed };
  };
