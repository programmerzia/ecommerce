# Wiring the Next.js Frontend to the API (FRONTEND_INTEGRATION.md)

The storefront and the admin in `frontend/` are finished as an interactive mockup: every screen works, on mock data held in React contexts and `localStorage`. They are kept as they are (ADR-017). This document says how each piece is switched from mock data to the Laravel API, one module at a time, without a rewrite.

---

## 1. What exists

`frontend/src/lib/api/` is the API layer. Components and contexts import from `@/lib/api`; nothing else calls `fetch`.

| File | Contents |
|---|---|
| `client.ts` | `api.get/post/put/patch/delete/paginated`, `ApiError`, `tokenStore`, `newIdempotencyKey()`, `API_ENABLED` |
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

Server Components have no access to `localStorage`, so server-side calls are public endpoints only until FE-09 moves the token into a cookie.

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

`tokenStore` keeps the token in `localStorage`. That is acceptable while integrating and unsuitable for production, because any injected script can read it.

Target design: Next route handlers under `frontend/src/app/api/session/` call the Laravel auth endpoints server-side and set the token in an `httpOnly`, `Secure`, `SameSite=Lax` cookie. Browser calls go to a Next proxy route that reads the cookie and adds the `Authorization` header. Only `tokenStore` and `API_BASE_URL` change; every caller of `api.*` stays the same. This also lets Server Components make authenticated calls.

---

## 7. Flutter

The mobile apps use the same contract. Differences: tokens go in platform secure storage, `device_name` is `android` or `ios`, and every request should send the app version header agreed in task MOB-01 so the API can ask old builds to update.
