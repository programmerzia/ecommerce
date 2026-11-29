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

## 7. Admin routes and toolkit (FE-A)

Shared building blocks live in `src/components/admin/` (each file has a header comment): `DataTable`, `FilterBar`, `StatCard`, `StatusBadge`, `Tabs`, `Drawer`, `EmptyState`, `ExportButton`, `charts/` (`LineChart`, `BarChart`, `DonutChart`, `Sparkline`), `QuickSearch`, `nav.ts` (the sidebar as data; every entry has a page, `PLANNED_NAV` is gone) and `usePagedList` in `ui.tsx` (now also carries `sort` and `filters`). `download()` / `saveBlob()` in `lib/api/client.ts` fetch a file with the staff session.

| Route | Screen | API |
|---|---|---|
| `/admin/categories` | Category tree, reorder (drag or arrows), create/edit with images and SEO fields, delete with the API's refusal shown | `GET/POST/PATCH/DELETE /admin/categories`, `PUT /admin/categories/reorder` |
| `/admin/brands` | Brand list with logos, create/edit/delete | `/admin/brands` |
| `/admin/attributes` | Attributes and their values, value ordering, swatch colours | `/admin/attributes`, `/admin/attributes/{id}/values` |
| `/admin/delivery-zones` | Fee, delivery days, COD and active flag per zone | `GET /admin/delivery-zones`, `PATCH /admin/delivery-zones/{id}` |
| `/admin/audit-log` | Audit trail with a before/after drawer | `GET /admin/audit-logs` |
| `/admin/orders/[id]` | Full order page: items with images, timeline, customer, address, payment, shipments, risk, notes, actions | `GET /admin/orders/{id}` and the order actions |
| `/admin/orders/[id]/print?doc=invoice\|packing&size=a4\|label` | Print views (A4 invoice, A4 packing slip, 100 x 150 mm label); store details (name, address, phone, VAT BIN) from the public settings via `useStoreInfo()` | `GET /admin/orders/{id}` |
| `/admin/products/new`, `/admin/products/[id]` | Full product editor (General, Variants and pricing, Images, Stock read-only) | `/admin/products`, `/admin/inventory` |
| `/admin` | Dashboard on a date range: KPI cards with the change against the previous period, sales line chart, orders by status and payment method donuts, top 5 products, low stock and pending actions; every widget loads and fails alone | `GET /admin/dashboard`, `/admin/reports/{sales,orders,products,inventory}` |
| `/admin/reports?tab=` | Tabs: sales, products, categories, brands, customers, orders, inventory, COD, coupons; CSV export per tab (needs `reports.export`) and a print layout | `GET /admin/reports/*`, `GET /admin/exports/{type}` |

**Report ranges.** `DateRangePicker` (`components/admin/`) keeps `from` and `to` in the URL (`useUrlParams`), so a report is shareable and survives refresh. The rules are in `lib/report-range.ts`: presets are Asia/Dhaka calendar days (Dhaka is UTC+6, never the browser's zone), a range is valid up to 366 days, `chooseGroup` picks day (up to 31 days), week (up to 120) or month for the sales series, and `formatBp` is the one formatter for shares, rates and changes (integer basis points, `null` shows "-"). `useReport` + `Widget` (`components/admin/reports/`) give each widget its own skeleton and retry. `RankBars` is the horizontal ranking chart. Tests: `tests/admin-reports.test.mjs`.
| `/admin/sms-gateway` (`sms.configure`) | SMS provider form (driver, base URL, sender id, SID, API key that is never shown, master switch, daily limit, sent today) and a "Send test SMS" panel | `GET/PUT /admin/sms-settings`, `POST /admin/sms-settings/test` |
| `/admin/notifications` | Templates, and the delivery log as a `DataTable` (status, event, recipient filters; the API has no date filter) with a detail drawer and Resend on failed rows (`409 NOTIFICATION_NOT_RESENDABLE` handled) | `/admin/notification-templates`, `/admin/notification-logs`, `POST /admin/notification-logs/{id}/resend` |
| `/admin/settings` | One tab per setting group, inputs by type (taka, percent, whole number, switch, validated link, textarea), save per group; a read-only banner for staff without `settings.update` (also after a `403`) | `GET/PUT /admin/settings` |

Server sorting: list screens pass `sort` (`name` / `-name`) to the API for the keys each list allows; a list whose API does not sort yet simply ignores it.

## 8. Store settings and the customer inbox (FE-B)

**Store info comes from the API.** `GET /settings/public` is read once on the server by `app/layout.tsx` (`loadPublicSettings()` in `lib/api/settings.ts`, revalidated every 5 minutes, never throws: the API being down gives `FALLBACK_SETTINGS`) and provided by `StoreSettingsProvider`; client components use `useStoreSettings()` and `useStoreInfo()` (`context/StoreSettingsContext.tsx`). Page titles use `generateMetadata` with the store name (`%s | Store name`). Used by: `Footer` (address, helpline, email, social links; each hidden when empty), `Navbar` (logo, name, announcement strip from `topbar_message_en/bn`, or built from `free_delivery_threshold` when empty), `WhatsAppButton` (hidden without `whatsapp_number`), `TrustBar` (COD limit, return window), invoice and packing slip (`vat_bin` is read defensively until the API returns it). The old mock district fee list in the Navbar is replaced by `DeliveryZonesMenu`, a read-only list of the active delivery zones from `GET /delivery/zones` (fee and ETA); the exact fee for an address is still shown by checkout. The footer's "Top Categories" and courier badges are still static.

**Customer inbox.** `lib/api/notifications.ts` (`inbox.list/markRead/markAllRead/unreadCount`). `NotificationBell` in the Navbar (signed-in only) shows `meta.unread_count` from `GET /notifications?unread=1&per_page=1`, polled every 60 s while the tab is visible (`lib/use-unread-count.ts`), a dropdown of the latest five, and mark all read. `/account/notifications` pages through the inbox (15 per page); a click marks the row read and opens the order when `order_public_id` is set. The bell and the page tell each other about changes through the `bd:inbox-changed` window event. Bangla title and body are shown when the locale is Bangla.

## 9. Reviews, support, saved addresses and devices (FE-D)

API layer: `lib/api/reviews.ts`, `support.ts`, `addresses.ts` (addresses and device sessions), `uploads.ts` (customer `POST /uploads`), `admin-engagement.ts` (admin reviews and support). Pure rules are tested in `tests/engagement-logic.test.mjs`.

| Route | Screen | API |
|---|---|---|
| Product page, reviews tab | `ProductReviews`: average and rating bars from `meta.breakdown` (a bar filters by that star), sort, "load more", photos in a lightbox, verified badge, seller reply. No free-text form: "Write a review" shows only when `GET /reviews/eligible` has a delivered line of this product, otherwise a note that reviews come from verified buyers | `GET /products/{slug}/reviews`, `GET /reviews/eligible`, `POST /order-items/{id}/review` |
| `/account/reviews` | Tabs "To review" and "My reviews" (status badge pending, published, rejected, hidden), form with stars, title, text and up to 5 photos, edit (photos kept unless replaced), delete. `?item=<order line id>` opens that line's form (the "Review" link on delivered lines of `/account/orders/[id]`). `REVIEW_NOT_ELIGIBLE` and `REVIEW_ALREADY_EXISTS` are explained in the form | `/reviews`, `/reviews/eligible`, `PUT/DELETE /reviews/{id}` |
| `/contact` | Public contact form (guest: name and phone; signed in: account details, order picker, up to 3 photos) and the store's contact details from the store settings. Shows the ticket number. A guest's order number is turned into the order id with `POST /orders/track` (number plus the phone given) because the ticket API takes the order id | `POST /support/tickets` |
| `/support/track` | Lookup by ticket number and phone, read-only thread | `GET /support/tickets/lookup` |
| `/account/support`, `/account/support/[id]` | Ticket list, thread, reply with photos, close. `TICKET_CLOSED` hides the reply box; a 429 says to wait a minute | `/support/tickets*` |
| `/account/addresses` | Saved addresses: add, edit, delete, make default, `ADDRESS_LIMIT_REACHED` explained, switched-off areas shown with a warning. The area picker is `AddressCascader`, which now takes `initial` (start on a saved address) and `hideHeading` | `/addresses*` |
| Checkout | When signed in and addresses exist: `SavedAddressPicker` (default preselected, `serviceable: false` disabled with a reason) fills the inline form; recipient and landmark come from the saved address. "Save this address" appears for a new address and calls `POST /addresses` after the order is placed, waiting at most 3 s and ignoring any failure | `/addresses` |
| `/account/security` | Signed-in devices, sign one out, sign out all others | `/auth/sessions*` |
| `/admin/reviews` (`reviews.view`, actions need `reviews.moderate`) | Status tabs with `meta.counts`, filters (rating, product id, text), `DataTable` with selection and bulk approve, reject, hide, a drawer with photos, product link and an EN/BN seller reply editor | `/admin/reviews*` |
| `/admin/support` (`support.view`, replies and changes need `support.reply`) | Status tabs with counts, filters (category, assignee, priority, search), a conversation drawer (customer, staff reply and internal note look different), public or internal reply toggle, status, priority and assignee, link to the order. The Support nav item shows the open count (one `per_page=1` request per navigation) | `/admin/support/tickets*` |

`AccountShell` (`components/account/`) is the frame of the new account pages: header, the tab strip (`account-links.ts` lists the pages, also used by the header menu) and the sign-in panel. The footer links Contact and Track a ticket.

Known gaps: the support list API has no `priority` filter, so the priority filter narrows the loaded page; admin review items carry no order id yet, so the drawer shows the order link only when the API adds `order`; sessions show the device name given at sign-in (no user agent is stored).

## 10. Returns, refunds and VAT display (FE-E)

- **API layer:** `lib/api/returns.ts` (types, `returnsApi`, `adminReturns`, `adminRefunds`, the pure form logic: `returnFormToPayload`, `validateReturnForm`, `canRequestReturn`, `receiveProblems`, `refundFormProblem`, `classifyReturnError`) and `lib/api/vat.ts` (`vatLine`). Money-moving POSTs (create return, receive, refund) take an `Idempotency-Key` from `createAttemptKeys()`: one key per form content, reused on retry, new when the body changes.
- **Storefront:** `OrderDetailView` takes `returnAs` (`"customer"` or the guest's `{ orderNumber, phone }`) and shows `ReturnPanel` only while `return_eligible_until` is in the future and a line has `returnable_quantity > 0`. The refund estimate shown after sending is the API's `refund_total`; the client never adds prices. Guests cannot attach photos. `/account/returns` and `/account/returns/[id]` list and track a return; the customer response has no refund reference (only the admin one does).
- **Admin:** `/admin/returns` (`returns.view`; actions `returns.manage`; refund `payments.refund`), `/admin/returns/[id]` (approve, reject with reason, cancel, receive with resellable/damaged per item, refund), `/admin/refunds` (`payments.view`), and a Refund button plus `refunds[]` on `/admin/orders/[id]` (disabled with an explanation until money is collected). Receiving does not refund: the detail page shows the next step.
- **VAT:** every total uses `vatLine(order | quote, language)`: "VAT included (7.5%)" as a note when `tax_inclusive`, "VAT (7.5%)" as an added line otherwise, hidden at zero. The invoice prints the BIN from the store settings. The product page note reads `vat_rate_bp` / `vat_inclusive` from the store settings.
- **COD minimum:** `reasonText("order_value_below_minimum", language, quote.cod.min_order)` names the amount; `PaymentSelector` takes `codMinOrder`.

## 11. Admin tools: bulk actions, imports, exports, roles, SEO (FE-F)

- **API layer:** `lib/api/bulk.ts` (the shared bulk answer: `summariseBulk`, `bulkHeadline`; the import report: `inventoryImportReport`, `productImportReport`, `canConfirmImport`; CSV helpers `toCsv` / `csvCell` / `csvBlob`; the product and stock CSV templates; `printOrdersUrl` / `parsePrintIds`), `lib/api/admin-roles.ts` (roles, `GET /admin/permissions`, matrix rules: `isPermissionLocked`, `groupState`, `toggleGroup`, `classifyRoleError`) and `lib/api/sitemap.ts` (`sitemapUrls`, `fetchSitemapFeed`). Existing wrappers gained the new filters and `sort`: orders, products, inventory (plus `inventoryTools`: stock movements, bulk adjust, CSV import), coupons (redemptions, duplicate, bulk generate), customers (`customerAddresses`), staff, banners, pages, home sections, blocked phones, shipments (`adminShipments.list`, `.bulk`).
- **Toolkit:** `BulkResultDialog` (per-item result of a bulk call: a bulk answer is 200 even when items failed), `ImportDialog` (choose file, "Check file" always runs the dry run, "Apply" is offered only after a clean dry run with something to change, changing the file or mode discards the report), `BulkAdjustDialog`, `StockMovementsPanel`, `PrintSelected`, `ProductSeoFields`. `PageHeading` takes plain strings or `{ en, bn }`; `SortHeader` is the sortable title for a hand-built table.
- **Screens:**

| Route | Screen | API |
|---|---|---|
| `/admin/shipments` (`shipments.view`, moves `shipments.manage`) | Status tabs from `meta.counts`, filters (courier, zone, booked range, search, COD unsettled), sortable table, selection with bulk moves (result per shipment), single-row moves with the same confirm dialog as the order page, bulk print of packing slips, labels and invoices | `GET /admin/shipments`, `POST /admin/shipments/bulk`, `POST /admin/shipments/{id}/{move}` |
| `/admin/orders` | Bulk confirm, process, cancel (reason required), extra filters (district, courier, has shipment, coupon code, min and max total), Export CSV (`reports.export`, sends the date range as `from` / `to`), bulk print | `POST /admin/orders/bulk`, `GET /admin/exports/orders` |
| `/admin/orders/print?ids=a,b&doc=invoice\|packing&size=a4\|label` | One print job for up to 100 orders, each on its own page; orders that fail to load are listed (not printed) | `GET /admin/orders/{id}` |
| `/admin/coupons` | Redeemed count and discount given, a redemptions drawer, Duplicate (copy is switched off), Bulk generate with a CSV of the codes | `GET /admin/coupons/{id}/redemptions`, `POST /admin/coupons/{id}/duplicate`, `POST /admin/coupons/bulk-generate` |
| `/admin/inventory` | Stock levels and Stock movements tabs, bulk adjust of the selected rows (one Idempotency-Key per body), CSV import (mode set or add, dry run first), the store-wide threshold hint, CSV export | `GET /admin/stock-movements`, `POST /admin/inventory/bulk-adjust`, `POST /admin/inventory/import`, `GET /admin/exports/inventory` |
| `/admin/products` | New filters (stock, price range, featured), Duplicate, bulk activate / deactivate / delete / set category / set brand in one call, server CSV export, CSV import with dry run and a template; product editor has an SEO tab (EN and BN title and description with counters and a search-result preview) | `POST /admin/products/bulk`, `POST /admin/products/{id}/duplicate`, `GET /admin/products/export`, `POST /admin/products/import` |
| `/admin/roles` (`roles.manage`; read-only with `staff.view`) | Roles list, create and edit with a permission matrix grouped by module (EN and BN labels, select all per group); permissions you do not hold are disabled with a hint; `ROLE_IN_USE` and `ROLE_PROTECTED` shown in plain words; linked from Staff | `/admin/roles`, `GET /admin/permissions` |
| `/admin/customers` | Orders, total spent and last order columns, saved addresses in the drawer, CSV export, `?q=` read from the URL | `GET /admin/customers/{id}/addresses`, `GET /admin/exports/customers` |

- **Sorting:** every admin list sends only keys its API whitelists (see API_CONTRACT §5.43). Home sections can be sorted, but the move arrows work only in display order.
- **Storefront SEO:** `app/sitemap.ts` (from `GET /sitemap`, ten-minute cache, static routes when the API is down), `app/robots.ts` (disallows `/admin`, `/account`, `/checkout`, `/api`), `metadataBase` and canonical links. Product `generateMetadata` uses `productSeo()`: the SEO title and description, then the legacy `meta_*`, then the product name and short description. The language is kept in the browser (localStorage), so server metadata is English; `productSeo(p, "bn")` is ready for the day the locale reaches the server. Set `NEXT_PUBLIC_SITE_URL` in production (sitemap and canonical links use it).
- **Not built:** COD settlements (SHP-09, no backend yet). The audit-log and notification-log endpoints take no new filters or sort, so those screens are unchanged.
