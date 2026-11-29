/**
 * Same-origin proxy to the Laravel API (FE-09, docs/FRONTEND_INTEGRATION.md §6).
 *
 * The browser calls /api/proxy/<api path>; this forwards to API_SERVER_BASE_URL/<api path> and attaches the Bearer
 * token from the httpOnly cookie of the audience that path belongs to (`admin/*` staff, the rest customer).
 * Bodies (JSON and multipart uploads) are streamed, not buffered. Status, body and the useful headers come back as is.
 */

import { NextResponse, type NextRequest } from "next/server";
import { API_SERVER_BASE_URL } from "@/lib/api/client";
import {
  audienceForPath,
  errorEnvelope,
  isBlockedPath,
  proxyResponseHeaders,
  resolveUpstreamUrl,
  upstreamRequestHeaders,
} from "@/lib/session/core";
import { clearSessionCookies, hasSessionCookies, networkErrorResponse, readToken, rejectCrossSite, requestClientIp, upstreamFetch } from "@/lib/session/server";

export const dynamic = "force-dynamic";

type Context = { params: Promise<{ path: string[] }> };

async function proxy(request: NextRequest, context: Context): Promise<Response> {
  const crossSite = rejectCrossSite(request);
  if (crossSite) return crossSite;

  const { path: segments } = await context.params;
  const target = resolveUpstreamUrl(API_SERVER_BASE_URL, segments ?? [], request.nextUrl.search);
  if (!target) return NextResponse.json(errorEnvelope("NOT_FOUND", "Not found."), { status: 404 });

  const apiPath = segments.join("/");
  if (isBlockedPath(apiPath)) {
    return NextResponse.json(errorEnvelope("NOT_FOUND", "Sign in and out through /api/session."), { status: 404 });
  }

  const audience = audienceForPath(apiPath);
  const token = readToken(request, audience);
  const hasBody = request.method !== "GET" && request.method !== "HEAD" && request.body !== null;

  let upstream: Response;
  try {
    upstream = await upstreamFetch(target, {
      method: request.method,
      headers: upstreamRequestHeaders(request.headers, token, requestClientIp(request)),
      body: hasBody ? request.body : undefined,
      ...(hasBody ? { duplex: "half" as const } : {}),
      signal: request.signal,
    });
  } catch {
    return networkErrorResponse();
  }

  const response = new NextResponse(upstream.status === 204 || upstream.status === 304 ? null : upstream.body, {
    status: upstream.status,
    headers: proxyResponseHeaders(upstream.headers, token !== null),
  });
  // The token is dead (expired, revoked, signed out elsewhere): drop the cookies so the client shows signed out.
  if (upstream.status === 401 && hasSessionCookies(request, audience)) clearSessionCookies(response, audience);
  return response;
}

export const GET = proxy;
export const POST = proxy;
export const PUT = proxy;
export const PATCH = proxy;
export const DELETE = proxy;
