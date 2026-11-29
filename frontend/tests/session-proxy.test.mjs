import test from "node:test";
import assert from "node:assert/strict";

import {
  audienceForPath,
  clientIpFrom,
  isBlockedPath,
  isSameOriginRequest,
  proxyResponseHeaders,
  resolveUpstreamUrl,
  sessionCookieOptions,
  upstreamRequestHeaders,
  withoutToken,
} from "../src/lib/session/core.ts";

const BASE = "http://localhost:8010/api/v1";

test("the proxy builds URLs under the configured API base only", () => {
  assert.equal(resolveUpstreamUrl(BASE, ["products"], "?page=2&q=rice")?.href, "http://localhost:8010/api/v1/products?page=2&q=rice");
  assert.equal(resolveUpstreamUrl(BASE + "/", ["admin", "orders", "12"], "")?.href, "http://localhost:8010/api/v1/admin/orders/12");
  assert.equal(resolveUpstreamUrl(BASE, ["products", "চাল-৫কেজি"], "")?.origin, "http://localhost:8010");
});

test("the proxy refuses traversal, encoded separators and absolute URLs", () => {
  assert.equal(resolveUpstreamUrl(BASE, [], ""), null);
  assert.equal(resolveUpstreamUrl(BASE, ["..", "storage"], ""), null);
  assert.equal(resolveUpstreamUrl(BASE, ["products", "."], ""), null);
  assert.equal(resolveUpstreamUrl(BASE, ["a/../../etc"], ""), null);
  assert.equal(resolveUpstreamUrl(BASE, ["a\\b"], ""), null);
  assert.equal(resolveUpstreamUrl(BASE, ["http:", "", "evil.com"], ""), null);
  assert.equal(resolveUpstreamUrl(BASE, ["http:"], ""), null);
  assert.equal(resolveUpstreamUrl(BASE, ["user@evil.com"], ""), null);
  assert.equal(resolveUpstreamUrl(BASE, ["a\nb"], ""), null);
  assert.equal(resolveUpstreamUrl("not a url", ["products"], ""), null);
  // A crafted query cannot change the host either.
  assert.equal(resolveUpstreamUrl(BASE, ["products"], "?next=//evil.com")?.host, "localhost:8010");
});

test("admin paths carry the staff session, everything else the customer session", () => {
  assert.equal(audienceForPath("admin/orders"), "staff");
  assert.equal(audienceForPath("admin"), "staff");
  assert.equal(audienceForPath("auth/profile"), "customer");
  assert.equal(audienceForPath("cart"), "customer");
  assert.equal(audienceForPath("administrator"), "customer");
});

test("token-issuing and logout endpoints cannot be called through the proxy", () => {
  for (const path of ["auth/verify-otp", "auth/logout", "admin/auth/login", "admin/auth/logout", "AUTH/Verify-OTP", "auth/verify-otp/"]) {
    assert.equal(isBlockedPath(path), true, path);
  }
  assert.equal(isBlockedPath("auth/send-otp"), false);
  assert.equal(isBlockedPath("admin/auth/me"), false);
});

test("request headers: allow-list forwarded, Cookie and browser Authorization dropped, token attached", () => {
  const incoming = new Headers({
    Cookie: "bd_customer_token=secret",
    Authorization: "Bearer from-the-page",
    Host: "shop.example",
    Origin: "http://shop.example",
    "Accept-Language": "bn",
    "Idempotency-Key": "k-1",
    "X-Guest-Token": "g".repeat(43),
    "Content-Type": "multipart/form-data; boundary=x",
    "Content-Length": "1234",
  });
  const out = upstreamRequestHeaders(incoming, "tok");
  assert.equal(out.get("cookie"), null);
  assert.equal(out.get("host"), null);
  assert.equal(out.get("origin"), null);
  assert.equal(out.get("authorization"), "Bearer tok");
  assert.equal(out.get("accept-language"), "bn");
  assert.equal(out.get("idempotency-key"), "k-1");
  assert.equal(out.get("x-guest-token"), "g".repeat(43));
  assert.equal(out.get("content-type"), "multipart/form-data; boundary=x");
  assert.equal(out.get("content-length"), "1234");
  assert.equal(out.get("accept"), "application/json");
  assert.equal(upstreamRequestHeaders(incoming, null).get("authorization"), null);
});

test("response headers: Retry-After and request id kept, Set-Cookie dropped, authenticated answers not cached", () => {
  const upstream = new Headers({
    "Content-Type": "application/json",
    "Retry-After": "60",
    "X-Request-Id": "r-1",
    "Set-Cookie": "laravel_session=x",
    "Content-Encoding": "gzip",
    "Cache-Control": "public, max-age=60",
  });
  const out = proxyResponseHeaders(upstream, true);
  assert.equal(out.get("retry-after"), "60");
  assert.equal(out.get("x-request-id"), "r-1");
  assert.equal(out.get("set-cookie"), null);
  assert.equal(out.get("content-encoding"), null);
  assert.equal(out.get("cache-control"), "private, no-store");
  assert.equal(proxyResponseHeaders(upstream, false).get("cache-control"), "public, max-age=60");
});

test("same-origin check: safe methods pass, writes need same-origin", () => {
  const req = (method, secFetchSite, origin, host = "shop.example") => isSameOriginRequest({ method, secFetchSite, origin, host });
  assert.equal(req("GET", "cross-site", "https://evil.example"), true);
  assert.equal(req("POST", "same-origin", "https://shop.example"), true);
  assert.equal(req("POST", "cross-site", "https://shop.example"), false);
  assert.equal(req("POST", "same-site", null), false);
  assert.equal(req("DELETE", "none", null), false);
  // Without Sec-Fetch-Site the Origin host decides.
  assert.equal(req("POST", null, "https://shop.example"), true);
  assert.equal(req("PUT", null, "https://evil.example"), false);
  assert.equal(req("PATCH", null, "null"), false);
  assert.equal(req("POST", null, null), false);
  assert.equal(req("POST", null, "http://localhost:3000", "localhost:3000"), true);
  assert.equal(req("POST", null, "http://localhost:3001", "localhost:3000"), false);
});

test("cookie attributes: token httpOnly, marker readable, Lax, Secure in production, expiry from the token", () => {
  const token = sessionCookieOptions("token", "2026-12-27T10:00:00Z", true);
  assert.equal(token.httpOnly, true);
  assert.equal(token.secure, true);
  assert.equal(token.sameSite, "lax");
  assert.equal(token.path, "/");
  assert.equal(token.expires?.toISOString(), "2026-12-27T10:00:00.000Z");
  const marker = sessionCookieOptions("marker", null, false);
  assert.equal(marker.httpOnly, false);
  assert.equal(marker.secure, false);
  assert.equal(marker.expires, undefined);
  assert.equal(sessionCookieOptions("token", "garbage", false).expires, undefined);
});

test("the login answer reaches the browser without the token", () => {
  const data = withoutToken({ token: "1|abc", token_type: "Bearer", expires_at: "x", customer: { id: "01H" } });
  assert.deepEqual(data, { expires_at: "x", customer: { id: "01H" } });
});

test("the proxy never forwards a browser-supplied internal secret or X-Forwarded-For; it sets the derived client IP", () => {
  const incoming = new Headers({ "X-Internal-Secret": "stolen", "X-Forwarded-For": "6.6.6.6, 198.51.100.7" });
  const out = upstreamRequestHeaders(incoming, null, clientIpFrom(incoming, 1));
  assert.equal(out.get("x-internal-secret"), null);
  assert.equal(out.get("x-forwarded-for"), "198.51.100.7");
  assert.equal(upstreamRequestHeaders(incoming, null).get("x-forwarded-for"), null);
});

test("client IP is the entry the trusted proxy appended, never one the visitor chose", () => {
  const h = (xff, real) => new Headers({ ...(xff ? { "x-forwarded-for": xff } : {}), ...(real ? { "x-real-ip": real } : {}) });
  assert.equal(clientIpFrom(h("198.51.100.7")), "198.51.100.7");
  assert.equal(clientIpFrom(h("1.1.1.1, 198.51.100.7")), "198.51.100.7");
  assert.equal(clientIpFrom(h("198.51.100.7, 10.0.0.2"), 2), "198.51.100.7");
  assert.equal(clientIpFrom(h(null, "203.0.113.4")), "203.0.113.4");
  assert.equal(clientIpFrom(h("198.51.100.7"), 0), null);
  assert.equal(clientIpFrom(h("not-an-ip")), null);
  assert.equal(clientIpFrom(h("999.1.1.1")), null);
  assert.equal(clientIpFrom(h("2001:db8::1")), "2001:db8::1");
  assert.equal(clientIpFrom(h(null)), null);
});
