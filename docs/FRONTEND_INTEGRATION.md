# Wiring the Next.js Frontend to the API (FRONTEND_INTEGRATION.md)

The storefront and the admin in `frontend/` are finished as an interactive mockup: every screen works, on mock data held in React contexts and `localStorage`. They are kept as they are (ADR-017). This document says how each piece is switched from mock data to the Laravel API, one module at a time, without a rewrite.

---

## 1. What exists

`frontend/src/lib/api/` is the API layer. Components and contexts import from `@/lib/api`; nothing else calls `fetch`.

| File | Contents |
|---|---|
| `client.ts` | `api.get/post/put/patch/delete/paginated`, `ApiError`, `hasSession()`, `newIdempotencyKey()`; in the browser every call goes through the same-origin proxy (§6) |
| `server.ts` | `serverApi`: signed-in calls from Server Components, with the token read from the cookie (§6). Import from `@/lib/api/server`, not `@/lib/api` |
| `money.ts` | `Money` type, `formatMoney()`, `takaToPoisha()`, `poishaToTaka()` |
| `auth.ts` | `customerAuth` (OTP sign-in, profile, logout), `staffAuth`, `can()` |
| `locations.ts` | `locations.divisions/districts/upazilas/calculateDelivery` |

`frontend/.env.example` sets `NEXT_PUBLIC_API_URL`. While that variable is unset, `API_ENABLED` is false and the app can keep using mock data. **Nothing in the UI has been switched yet**; the mockup behaves exactly as approved.

Using it:

```ts
import { ApiError, customerAuth, locations, formatMoney } from "@/lib/api";

try {
  await customerAuth.sendOtp(phone);
} catch (e) {
  if (e instanceof ApiError && e.code === "OTP_RATE_LIMITED") {
    setError(`Try again in ${e.errors?.retry_after}s`);
  } else if (e instanceof ApiError) {
    setError(e.fieldError("phone") ?? e.message);   // message is already in the user's language
  }
}

const quote = await locations.calculateDelivery(upazilaId);
formatMoney(quote.delivery_charge, language);        // "৳ 60" / "৳ ৬০"
```

Rules for this layer:

1. One file per backend module, named after it. Types for API shapes live next to the calls, prefixed `Api`.
2. Branch on `ApiError.code`, never on `message`.
3. Money stays `{ amount, currency }` with integer poisha until the moment it is displayed.
4. The client never computes a price, a discount, a delivery fee or a total. It displays what the API returned.
5. Orders, payments and refunds send an idempotency key created once per button press: `api.post(path, body, { idempotencyKey })`.

---

## 2. Migration map

Each row is one frontend task in `docs/tasks/`. Do them in this order; each depends only on backend modules listed in its row.

| # | Mock today | Becomes | Backend needed |
|---|---|---|---|
| FE-01 | `AuthContext.login(phone)` creates a fake user; `PhoneLoginModal` accepts any code | `customerAuth.sendOtp` / `verifyOtp`; on load, `customerAuth.profile()` if a token exists | Identity (built) |
| FE-02 | `AddressCascader` reads `data/bangladesh-locations.ts`, string ids, binary zone | `locations.*` with numeric ids; delivery fee from `calculateDelivery`; `Address` stores `upazila_id` | Geo (built) |
| FE-03 | `AuthContext.isAdmin` toggle in `localStorage`; no admin login | Admin login page using `staffAuth`; `admin/layout.tsx` guards on `staffAuth.me()`; menus filtered with `can()` | Identity (built) |
| FE-04 | `data/mock-products.ts`, `lib/catalog.ts` filtering in the browser | `catalog.ts`: server-side filtering, sorting, pagination; product page by slug; Server Components fetch with `revalidate` | Catalog |
| FE-05 | `CartContext` in `localStorage`, `cart-calculations.ts` | `cart.ts`; context holds the server cart; guest token generated once and sent as `X-Guest-Token`; merge after sign-in | Cart |
| FE-06 | `WishlistContext` in `localStorage` | `wishlist` endpoints when signed in; keep local list for guests and sync on sign-in | Cart |
| FE-07 | `checkout/page.tsx` builds the order and calls `OrderContext.placeOrder` | `checkout.calculate` for the summary; `checkout.placeOrder` with an idempotency key; follow `payment.redirect_url` for online methods | Checkout, Orders |
| FE-08 | `BkashSimulatorModal` fakes a payment | Removed. Redirect to the gateway; a return page polls `/payments/{id}/status` | Payments |
| FE-09 | Token in `localStorage` | httpOnly cookie through Next route handlers (see §6) | none |
| FE-10 | `OrderContext` mock orders; `track-order` searches local state | `orders.ts`: list, detail, `POST /orders/track`; stepper driven by `display_status` and `timeline` | Orders |
| FE-11 | Admin orders, products, inventory, coupons pages mutate local state | Admin API modules: tables paginated server-side, each action one endpoint | Orders, Catalog, Inventory, Promotions |
| FE-12 | `CourierBookingModal` fakes a consignment | `POST /admin/orders/{id}/shipments` | Shipping |
| FE-13 | `ReturnRequestModal`, `ProductReviews` local only | Returns and reviews endpoints | Returns, Engagement |

Screens the SRS requires that the mockup does not have yet (saved addresses, support tickets, notifications, CMS pages, admin customers, returns, reviews moderation, settings, reports) are new UI work listed under FE-14 onward.

---

## 3. Type changes to expect

`frontend/src/types/index.ts` was written for the mockup. The API differs in these ways (ADR-011, ADR-012, ADR-018):

| Mockup type | API shape |
|---|---|
| `price: number` (taka) | `{ amount: number, currency: "BDT" }` in poisha |
| `Product.nameEn`, `nameBn` | `name_en`, `name_bn` (snake_case throughout) |
| `ProductVariant.color/size/storage` | `attributes: [{ code: "color", name_en, name_bn, value_en, value_bn }]` |
| `Product.categoryEn: string` | `category: { slug, name_en, name_bn }` |
| `Address.division/district/upazila` as names, `deliveryZone` binary | `division_id`, `district_id`, `upazila_id` plus names; zone is one of three codes and comes from the API |
| `OrderStatus` (12 labels) | `display_status` (the same 12 labels) plus `status`, `payment_status`, `shipments[].status` |
| `PaymentStatus` (4 values) | 8 values, see APP_FLOW §7.2 |
| `Order.id: "ord-1001"` | ULID string; `order_number` like `ORD-7K3M9Q2X` |
| `Coupon` held in the client | Only `{ code, discount }` on the cart; rules stay on the server |
| `CartItem.maxStock`, `price` | `max_quantity`, `unit_price`, plus `price_changed`, `quantity_adjusted` flags |

Recommended approach: keep the existing component props, and convert in the API layer with small mapper functions (`toProduct(apiProduct)`), then remove the mappers screen by screen. That keeps each task small and the UI stable.

---

## 4. Where to fetch

| Page | Fetch in | Why |
|---|---|---|
| Home, category, product pages | Server Components, `api.get(path, { next: { revalidate: 60 } })` | SEO and fast first paint (ADR-001) |
| Search suggestions, cart, checkout, account, admin | Client, through contexts or hooks | Personal and interactive |
| Stock and price on the product page | Server render, then a client refresh on mount | A cached page must not show stale stock at the moment of purchase |

Public pages call `api` with `next: { revalidate }` and read no cookies, so they stay cached. A signed-in Server Component uses `serverApi` from `@/lib/api/server`, which reads the session cookie and therefore makes that page dynamic (§6).

---

## 5. Example: switching the address form (FE-02)

`AddressCascader` today imports the static lists. The switch:

```tsx
const [divisions, setDivisions] = useState<ApiLocation[]>([]);
const [districts, setDistricts] = useState<ApiLocation[]>([]);
const [upazilas, setUpazilas] = useState<ApiLocation[]>([]);

useEffect(() => { locations.divisions().then(setDivisions); }, []);
useEffect(() => { if (divisionId) locations.districts(divisionId).then(setDistricts); }, [divisionId]);
useEffect(() => { if (districtId) locations.upazilas(districtId).then(setUpazilas); }, [districtId]);

useEffect(() => {
  if (!upazilaId) return;
  locations.calculateDelivery(upazilaId)
    .then((quote) => onDeliveryQuote(quote))                       // fee, ETA, COD availability, zone
    .catch((e) => e instanceof ApiError && e.code === "LOCATION_NOT_SERVICEABLE" && setUnavailable(true));
}, [upazilaId]);
```

Render `language === "bn" ? item.name_bn : item.name_en`. The pseudo-districts "Dhaka (City)" and "Dhaka Suburbs" disappear: there is one Dhaka district, its thanas are inside-Dhaka and its upazilas are suburbs, and the API decides which.

---

## 6. Token storage (FE-09)

Built. No Bearer token is readable by page JavaScript: it lives in an httpOnly cookie that only Next route handlers read. The design differs from the first sketch in three ways: a readable marker cookie per audience, path-based token selection in the proxy, and the token-issuing endpoints being refused by the proxy.

**Route handlers** (`frontend/src/app/api/`):

| Route | Does |
|---|---|
| `POST /api/session/customer/verify-otp` | Body `{ phone, code, name? }`. Calls `POST /auth/verify-otp` (adds `device_name: "web"`), sets the customer cookies, returns the API envelope without `token` / `token_type` (`{ customer, is_new_customer, expires_at }`). A failure (422 `OTP_INVALID`, 429 with `Retry-After`) is returned unchanged. |
| `POST /api/session/customer/logout` | Revokes the token (`POST /auth/logout`) and clears the customer cookies, even when the API is unreachable. |
| `POST /api/session/staff/login` | Body `{ email, password }`. Calls `POST /admin/auth/login` (`device_name: "admin-web"`), sets the staff cookies, returns `{ staff, expires_at }`. |
| `POST /api/session/staff/logout` | Revokes (`POST /admin/auth/logout`) and clears the staff cookies. |
| `GET/POST/PUT/PATCH/DELETE /api/proxy/<api path>` | Forwards to `<API base>/<api path>` with the query string. Attaches the staff token for `admin/*` paths and the customer token for every other path, never the other one. Streams the request body (JSON and multipart uploads) and the response body. |

`send-otp`, the profile and every other call go through the proxy. The proxy refuses (404) `auth/verify-otp`, `admin/auth/login` and both logouts: the first two would hand the token to page JavaScript, the logouts must clear the cookie.

**Cookies.** All `Path=/`, `SameSite=Lax`, `Secure` in production (`SESSION_COOKIE_SECURE=false` turns that off for a production build served over plain http on a LAN host; never in a real deployment), and they expire at the token's `expires_at`.

| Cookie | httpOnly | Value |
|---|---|---|
| `bd_customer_token` | yes | customer Bearer token |
| `bd_customer_session` | no | `1`: a customer session exists |
| `bd_staff_token` | yes | staff Bearer token |
| `bd_staff_session` | no | `1`: a staff session exists |

The marker cookies are not credentials. `hasSession(audience)` reads them so the client can decide without a round trip whether to restore the profile on load (`AuthContext`, `StaffContext` call `customerAuth.profile()` / `staffAuth.me()` through the proxy) and whether to send the guest cart token. The guest cart token (`X-Guest-Token`) stays in `localStorage`: it is not an account credential.

**Proxy rules** (`frontend/src/lib/session/core.ts`, unit tested in `tests/session-proxy.test.mjs`):

- Target: only the configured API base (`API_URL`, else `NEXT_PUBLIC_API_URL`). Empty, `.` and `..` segments, encoded `/` or `\`, `:` and `@` in a segment are refused (404), and the built URL must stay under the base origin and path.
- Request headers forwarded: `Accept`, `Accept-Language`, `Content-Type`, `Content-Length`, `Idempotency-Key`, `X-Guest-Token`, `X-Request-Id`. The browser's `Cookie` and `Authorization` are never forwarded.
- Response: status and body unchanged (401, 409, 422 envelopes included); headers `Content-Type`, `Content-Disposition`, `Cache-Control`, `Retry-After`, `X-Request-Id`, `X-RateLimit-*`, `ETag`, `Last-Modified`, `Location`. `Set-Cookie` from the API is dropped. An answer made with a token gets `Cache-Control: private, no-store`.
- A 401 from the API clears the cookies of that path's audience, so a stale session ends up signed out on the next call.

**CSRF.** The cookies authenticate writes, so every non-GET/HEAD/OPTIONS request to the proxy and the session handlers must be same-origin: `Sec-Fetch-Site: same-origin` when the browser sends it, else an `Origin` whose host equals the request's `Host` (or `X-Forwarded-Host`). A request with neither header is refused too. The refusal is `403 CROSS_SITE_REQUEST`. With `SameSite=Lax` a cross-site form POST or `fetch` does not carry the cookie in the first place; the header check is the second layer (it also covers same-site, cross-origin pages such as another subdomain). The API's GET endpoints change nothing, so GET is not checked.

**Server Components.** `serverApi` (`@/lib/api/server`) reads the token cookie of the path's audience with `cookies()` and calls the API directly with `cache: "no-store"`. Only signed-in pages may use it: reading cookies makes a page dynamic, so the `revalidate = 60` storefront pages keep using `api` and stay cached. A Server Component cannot set cookies, so a 401 there throws `ApiError`; the next browser call through the proxy clears the stale cookie.

**Migration.** The old `localStorage` keys `bd_ecom_token` and `bd_ecom_staff_token` are deleted when the app loads; anyone signed in before FE-09 signs in again.

**Configuration.** `API_URL` (server only, optional) points the proxy and Server Components at an internal API address; without it they use `NEXT_PUBLIC_API_URL`. The browser no longer calls the API origin, so the API's CORS settings are not involved for the web app. Photos are still loaded from the API's media origin.

---

## 7. Flutter

The mobile apps use the same contract. Differences: tokens go in platform secure storage, `device_name` is `android` or `ios`, and every request should send the app version header agreed in task MOB-01 so the API can ask old builds to update.
