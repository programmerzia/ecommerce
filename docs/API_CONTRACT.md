# API Contract (API_CONTRACT.md)

**Base URL:** `{APP_URL}/api/v1` (local: `http://localhost:8000/api/v1`)
**Status:** §1 to §5 describe endpoints that exist and are tested. §6 lists the endpoints each remaining module must deliver. Update this file in the same pull request that adds or changes an endpoint.

---

## 1. Conventions

| Topic | Rule |
|---|---|
| Format | JSON in, JSON out, UTF-8. The API answers JSON even without an `Accept` header. |
| Auth | `Authorization: Bearer <token>`. Customer tokens work on customer routes only, staff tokens on `/admin/*` only. |
| Language | `Accept-Language: en` or `bn` selects the language of `message` (the text comes from `backend/lang/bn.json`; a test fails when a `__()` string has no Bangla). Entities always carry both `name_en` and `name_bn`. Laravel's own validation sentences (`errors.<field>[]`) are English only. |
| Money | `{ "amount": 145000, "currency": "BDT" }`. `amount` is an integer number of poisha (৳1,450.00). Requests send integer poisha. No decimals, no floats, anywhere. |
| Ids | Customers, orders, payments and returns are identified by an opaque string `id` (ULID). Catalogue items by `slug` or numeric id. |
| Time | ISO 8601, UTC: `2026-11-26T15:44:42+00:00`. |
| Pagination | `?page=1&per_page=20` (max 100). The response carries `meta`. |
| Idempotency | Endpoints marked ⟳ require `Idempotency-Key: <uuid>`. Use one key per user action and resend the same key on retry. A replay returns the original response with `Idempotent-Replayed: true`. |
| Guests | Guest carts and guest checkout send `X-Guest-Token: <opaque string the client generated and stored>`: 32 to 128 random characters from `A-Za-z0-9_-` (a UUID without dashes, or 32 random bytes in base64url). Only its sha256 hash is stored, so treat it as a secret and keep it in the browser (it is the key to the guest cart). |
| Tracing | Every response has `X-Request-Id`. Show it on error screens; it finds the request in the logs. |
| Rate limits | 120 requests per minute per IP for guests (the real visitor IP via trusted proxies, see ARCHITECTURE §11), 300 per signed-in user. Auth endpoints 20 per minute, plus per-phone OTP limits. `429` responses carry `Retry-After`. |
| Versioning | Additive changes only inside v1. Removing or renaming a field requires v2. |

---

## 2. Envelope

Success:

```json
{ "success": true, "message": "OK", "data": { } }
```

Paginated success:

```json
{
  "success": true,
  "message": "OK",
  "data": [ ],
  "meta": { "current_page": 1, "per_page": 20, "total": 150, "last_page": 8 }
}
```

Error:

```json
{
  "success": false,
  "message": "Validation failed",
  "code": "VALIDATION_FAILED",
  "errors": { "phone": ["Enter a valid Bangladeshi mobile number, e.g. 01712345678."] }
}
```

`code` is always present on errors and is stable. `errors` is present for validation failures (field name to messages) and for business errors that carry detail (for example `{ "retry_after": 840 }`).

---

## 3. HTTP status codes

| Status | Meaning |
|---|---|
| 200 | Success |
| 201 | Created |
| 400 | Malformed request (missing `Idempotency-Key`) |
| 401 | No token, or the token is invalid, expired or for the other audience |
| 403 | Authenticated but not allowed |
| 404 | No such route or record. Also returned for records that belong to someone else. |
| 409 | Conflict with current state (out of stock, illegal status transition, request still in progress) |
| 422 | Validation failed or a business rule refused the request |
| 429 | Rate limited |
| 500 | Server error. `message` is generic outside debug mode. |
| 503 | `/health` only: a dependency is down |

---

## 4. Error codes

Add a row here before throwing a new code.

**Platform (implemented)**

| Code | Status | When |
|---|---|---|
| `NOTIFICATION_NOT_RESENDABLE` | 409 | Resend of a notification that is not `failed` (a sent message would text the customer twice). |
| `VALIDATION_FAILED` | 422 | A field failed validation. See `errors`. |
| `UNAUTHENTICATED` | 401 | Sign in again. |
| `FORBIDDEN` | 403 | The staff member lacks the permission. |
| `NOT_FOUND` | 404 | |
| `RATE_LIMITED` | 429 | See `Retry-After`. |
| `SERVER_ERROR` | 500 | |
| `HTTP_<status>` | any | Any other framework HTTP error, e.g. `HTTP_405`. |
| `IDEMPOTENCY_KEY_REQUIRED` | 400 | |
| `IDEMPOTENCY_KEY_REUSED` | 422 | Same key, different body. Generate a new key. |
| `IDEMPOTENCY_IN_PROGRESS` | 409 | The first request has not finished. Wait and retry with the same key. |

**Identity and Geo (implemented)**

| Code | Status | When |
|---|---|---|
| `OTP_RATE_LIMITED` | 429 | Too many codes requested. `errors.retry_after` seconds. |
| `OTP_INVALID` | 422 | Wrong, expired, already used, or too many wrong attempts. Request a new code. |
| `ACCOUNT_UNAVAILABLE` | 403 | The customer is blocked or deleted. |
| `INVALID_CREDENTIALS` | 401 | Staff login failed. |
| `LOCATION_NOT_SERVICEABLE` | 422 | No active delivery zone for that upazila. |

**Engagement and addresses (implemented)**

| Code | Status | When |
|---|---|---|
| `REVIEW_NOT_ELIGIBLE` | 422 | `POST /order-items/{id}/review` for a line that is not in a completed (delivered) order of the signed-in customer, or does not exist. |
| `REVIEW_ALREADY_EXISTS` | 409 | That order line already has a review (edit it with `PUT /reviews/{id}`). |
| `TICKET_CLOSED` | 422 | A message to a closed support ticket (customer), or a staff reply to one (set the status back first). |
| `ADDRESS_LIMIT_REACHED` | 422 | The customer already has 10 saved addresses. |

**Catalog (implemented)**

| Code | Status | When |
|---|---|---|
| `CATEGORY_INVALID_PARENT` | 422 | A category was moved under itself or one of its own descendants. |
| `CATEGORY_HAS_CHILDREN` | 409 | Delete refused: the category still has subcategories. |
| `CATEGORY_HAS_PRODUCTS` | 409 | Delete refused: a product (any status, not deleted) lists the category as primary or additional. |
| `BRAND_HAS_PRODUCTS` | 409 | Delete refused: a product (any status, not deleted) uses the brand. |
| `ATTRIBUTE_IN_USE` | 409 | Delete refused: a variant (removed variants included) uses the attribute or value. |
| `VARIANT_HAS_STOCK` | 409 | A product update would remove a variant, or `DELETE /admin/products/{id}` would delete a product, while a variant still has stock on hand (and so possibly reserved). `errors.skus` lists them. Adjust the stock to zero (`POST /admin/inventory/{variantId}/adjust`) or deactivate the variant / archive the product instead. |

**Inventory (implemented: INV-01 to INV-03, INV-05)**

| Code | Status | When |
|---|---|---|
| `OUT_OF_STOCK` | 409 | A reservation (place-order, cart checks later) or a stock decrease asked for more than is available (`on_hand - reserved`). Nothing was reserved: all lines or none. `errors.lines` has one entry per short line: `{ "variant_id": 12, "requested": 3, "available": 1 }`. |

| `VARIANT_NOT_STOCKABLE` | 409 | Stock receive, adjustment or threshold change refused: the variant's product is deleted. (A removed or unknown variant is `404 NOT_FOUND`.) |

```json
{ "success": false, "message": "Some items are no longer available in the quantity requested.", "code": "OUT_OF_STOCK",
  "errors": { "lines": [{ "variant_id": 12, "requested": 3, "available": 1 }, { "variant_id": 15, "requested": 1, "available": 0 }] } }
```

Product and variant invariants (selling above regular, duplicate SKU, duplicate combination, mixed attribute sets, two defaults, a variant id of another product, an incomplete image reorder) are reported as `VALIDATION_FAILED` with field paths such as `errors["variants.1.sku"]`, so the admin form can mark the field.

**Cart and wishlist (implemented: CRT-01 to CRT-05)**

| Code | Status | When |
|---|---|---|
| `GUEST_TOKEN_REQUIRED` | 422 | A cart write without `Authorization` and without `X-Guest-Token` (also `POST /cart/merge` without the guest token). Reads without a token answer an empty cart. |
| `GUEST_TOKEN_INVALID` | 422 | `X-Guest-Token` is not 32 to 128 characters of `A-Za-z0-9_-`. |
| `PRODUCT_UNAVAILABLE` | 409 | The variant (cart) or product (wishlist) does not exist, is inactive, or its product is not active. `errors.variant_id` / `errors.product_id`. |
| `OUT_OF_STOCK` | 409 | Adding a variant with no available stock. Same `errors.lines` shape as above. Lowering stock later never errors: the line is shown clamped. |
| `QUANTITY_LIMIT_EXCEEDED` | 422 | The line would hold more than `cart.max_quantity_per_line` (10). `errors.max_quantity`. |
| `CART_FULL` | 422 | A new line would exceed `cart.max_lines` (50). `errors.max_lines`. |
| `CART_EMPTY` | 422 | Apply-coupon with nothing buyable in the cart (also reserved for Checkout). |
| `COUPON_*` | 422 | Apply-coupon with a code the Promotions contract rejects: one of the codes of the Promotions table below. The cart is unchanged. |
| `WISHLIST_FULL` | 422 | The wishlist holds `cart.wishlist_max_items` (200). |
| `NOT_FOUND` | 404 | `PUT /cart/items/{id}` for a line that is not in the caller's cart. |
| `UNAUTHENTICATED` | 401 | A cart request carried a Bearer token that is not a valid customer token (it is not treated as a guest). |
| `RATE_LIMITED` | 429 | More than 60 cart writes per minute per customer or guest token. |

**Checkout, Orders and Payments (implemented: CHK-01 to CHK-04, ORD-01 to ORD-06, ORD-09, PAY-01)**

| Code | Status | When |
|---|---|---|
| `CART_EMPTY` | 422 | Calculate, payment methods or place-order with nothing buyable in the cart (no cart, no token, or every line sold out). |
| `LOCATION_NOT_SERVICEABLE` | 422 | The `upazila_id` is unknown or inactive, or its zone is inactive (same code as Geo). |
| `COD_NOT_AVAILABLE` | 422 | Place-order with `cod` when the quote refuses it. `errors.reasons`: list of `zone_not_supported`, `product_not_eligible`, `order_value_above_limit` (grand total above the `cod_limit` setting), `order_value_below_minimum` (**new**: grand total below the `cod_min_order` setting when it is above 0); `errors.cod_limit`, `errors.cod_min_order`: Money. |
| `PAYMENT_METHOD_UNAVAILABLE` | 422 | **New.** Place-order with a method that is switched off in `config/payments.php` or has no provider driver. Today every online method (`bkash`, `nagad`, `card`): launch is COD only. `errors.payment_method`. |
| `CHECKOUT_TOTAL_CHANGED` | 409 | The server's grand total differs from `expected_total` (a price, the stock-clamped quantity, a delivery fee or a setting changed). `errors.expected_total` echoes what was sent and `errors.quote` is the full new quote (the same shape as `POST /checkout/calculate` `data`). Show it and ask the customer to confirm; resend with the new total and a **new** `Idempotency-Key`. Nothing was written. (The error envelope has no `data`, so the quote travels in `errors`; this replaces "`data` carries the new quote".) |
| `OUT_OF_STOCK` | 409 | Place-order: a line could not be reserved (someone bought the stock between the quote and the order). `errors.lines` as above. Nothing was written: no order, no reservation, no payment, the cart is unchanged. |
| `COUPON_*` | 422 | Place-order with a stored coupon that no longer applies, or that lost the race for its last use or the person's last use (`COUPON_USAGE_LIMIT`, `COUPON_CUSTOMER_LIMIT`). Nothing was written: no order, no reservation, no payment, no use taken; the cart is unchanged. Calculate does not fail: it reports `coupon.valid = false` with `coupon.error_code`. |
| `INVALID_STATUS_TRANSITION` | 409 | An order or payment status change that its transition map does not allow, or the record changed concurrently. `errors`: `{ "from": "cancelled", "to": "confirmed" }`. Returned by the admin order transitions (`/confirm`, `/process`) and by the order and payment lifecycles. |
| `ORDER_NOT_CANCELLABLE` | 409 | **New.** Cancel on an order that is already `completed` (`errors.status`), or whose parcel has been handed to the courier (a shipment `picked_up` or later: `errors: { "status": "processing", "reason": "dispatched" }`). Cancelling an already cancelled order is not an error: it succeeds and changes nothing. |
| `NOT_FOUND` | 404 | Order endpoints: an order that does not exist or is not the caller's (customer endpoints never say which), or, for `POST /orders/track` and `POST /orders/cancel`, an order number and phone that do not match (one generic message, never saying which half was wrong). |
| `RATE_LIMITED` | 429 | `POST /orders/track` and `POST /orders/cancel`: more than 10 per minute per IP. |

**Shipping (implemented: SHP-01, SHP-11, SHP-07, PAY-09)**

| Code | Status | When |
|---|---|---|
| `ORDER_NOT_SHIPPABLE` | 409 | **New.** `POST /admin/orders/{id}/shipments` on an order that is not `confirmed` or `processing`. `errors.status`. |
| `SHIPMENT_ALREADY_EXISTS` | 409 | **New.** The order already has a live (not `cancelled`) shipment. `errors.shipment_id`. Cancel it first to book another. |
| `INVALID_STATUS_TRANSITION` | 409 | A shipment move its transition map does not allow (APP_FLOW §7.3), e.g. `pending -> delivered` or `picked_up -> cancelled`. `errors: { from, to }`. Asking for the status the shipment already has is not an error: `200`, nothing changes. |
| `VALIDATION_FAILED` | 422 | Booking: also `errors.cod_amount` when it is above what is due on the order, `errors.consignment_id` when that consignment id is already recorded for the same courier name, `errors.courier` for a courier without a driver or not enabled. |
| `NOT_FOUND` | 404 | Unknown order or shipment id. |

**Promotions: coupons (implemented: PRM-01 to PRM-03)**

Every coupon rejection has its own code. Where they surface: `POST /cart/coupon` (422, the cart unchanged), `coupon.error_code` of the cart and of the quote (no failure), and `POST /checkout/place-order` (422, nothing written). Checked in this order; the first failure wins.

| Code | Status | When |
|---|---|---|
| `COUPON_INVALID` | 422 | No coupon has this code, or staff switched it off. |
| `COUPON_NOT_STARTED` | 422 | **New.** `now < starts_at`. `errors.starts_at`. |
| `COUPON_EXPIRED` | 422 | `now >= ends_at`. `errors.ends_at`. |
| `COUPON_USAGE_LIMIT` | 422 | `used_count >= usage_limit` (every use taken; at place-order also: the last use went to a parallel order). |
| `COUPON_FIRST_ORDER_ONLY` | 422 | **New.** A first-order coupon, and the customer (by account or phone) has an order that is not cancelled. Judged once the person is known: a signed-in cart and quote, and always at place-order. |
| `COUPON_CUSTOMER_LIMIT` | 422 | **New.** The person has used it `usage_limit_per_customer` times (unreleased redemptions counted by the order phone, or the customer account). Judged like the previous row. `errors.usage_limit_per_customer`. |
| `COUPON_NOT_APPLICABLE` | 422 | **New.** The coupon is scoped to products or categories and no line of the cart is in scope. |
| `COUPON_MIN_SPEND` | 422 | Cart subtotal (all buyable lines, before discount) below `min_order_amount`. `errors: { "min_order_amount": Money, "short_by": Money }`. |
| `COUPON_IN_USE` | 409 | **New.** Admin: delete a coupon that has ever been used (deactivate it instead), or change the code of one that has. |

**Staff, customers, COD risk (implemented: FND-05, FND-12, ORD-07)**

| Code | Status | When |
|---|---|---|
| `LAST_SUPER_ADMIN` | 409 | Deactivating, or taking the `super-admin` role from, the only active super admin. Make someone else a super admin first. |
| `ROLE_PROTECTED` | 409 | Editing `super-admin`, renaming a built-in role, or deleting `admin` / `super-admin`. |
| `ROLE_IN_USE` | 409 | Deleting a role that staff still hold. `errors.staff_count` says how many. |
| `CANNOT_CHANGE_OWN_ACCESS` | 409 | A staff member tried to change their own roles or deactivate themselves. |
| `FORBIDDEN` | 403 | Also: granting or removing `super-admin` (or creating a member with it) without being a super admin. |
| `PHONE_BLOCKED` | 403 | `POST /checkout/place-order` with `payment_method: cod`, and the customer's phone or the delivery contact's phone is on the COD blocklist. Nothing is written (no order, reservation or coupon use); the cart is untouched. Like every refusal it is replayed for the same `Idempotency-Key`. |
| `RISK_REVIEW_NOT_PENDING` | 409 | `POST /admin/orders/{id}/risk/clear` on an order that is not flagged, or was already cleared. |

**Returns and refunds (implemented: RET-01..03, PAY-08)**

| Code | Status | When |
|---|---|---|
| `ORDER_NOT_DELIVERED` | 422 | **New.** A return for an order with no delivered shipment. `errors.status` is the order status. |
| `RETURN_WINDOW_CLOSED` | 422 | More than `return_window_days` (setting, 7) have passed since the delivery. `errors.return_eligible_until`. |
| `RETURN_QUANTITY_EXCEEDED` | 422 | A line asks for more than delivered minus what the order's other returns hold (open returns: requested units; received ones: received units; rejected and cancelled hold nothing). `errors.items: [{ order_item_id, requested, returnable }]`. Checked under a lock on the order row, so two parallel requests cannot both take the last unit. |
| `INVALID_STATUS_TRANSITION` | 409 | A return move its map does not allow (APP_FLOW §7.4), e.g. receive before approve, cancel after receive, refund a return that is not `received`. `errors: { from, to }`. |
| `PAYMENT_NOT_COLLECTED` | 409 | **New.** A refund on a payment that was never collected (`pending` COD, `failed`, `cancelled`) or is already fully `refunded`. `errors.status`. |
| `REFUND_EXCEEDS_PAYMENT` | 422 | The refund would take the payment's refunded total above its amount. `errors: { amount, paid, refunded, refundable }` (Money). Enforced by one conditional `UPDATE payments SET refunded_amount = refunded_amount + :a WHERE ... AND refunded_amount + :a <= amount`. |
| `REFUND_EXCEEDS_RETURN` | 422 | **New.** `POST /admin/returns/{id}/refund` with an `amount` above the return's `refund_total` (or a return worth 0). `errors: { amount, refund_total }`. |
| `REFUND_METHOD_UNAVAILABLE` | 422 | **New.** `method: original` for a payment without a refund-capable gateway (every COD payment). Record a manual refund (`bkash`, `nagad`, `bank`, `cash`). |
| `VALIDATION_FAILED` | 422 | Also: an `order_item_id` that is not in the order (`errors["items.N.order_item_id"]`), received units above the requested quantity. |

**Reserved for the modules to come**

| Code | Status | Module |
|---|---|---|
| `PAYMENT_INIT_FAILED`, `PAYMENT_NOT_VERIFIED`, `PAYMENT_ALREADY_COMPLETED` | 422 / 409 | Payments |
| `COURIER_BOOKING_FAILED` | 422 | Shipping |
| `REVIEW_NOT_ELIGIBLE` | 422 | Engagement |

---

## 5. Implemented endpoints

### 5.1 Platform

| Method | Path | Auth | Purpose |
|---|---|---|---|
| GET | `/health` | none | `{ status: "ok" | "degraded", checks: { database, cache }, time }`. 503 when degraded. |

### 5.2 Customer authentication

| Method | Path | Auth | Purpose |
|---|---|---|---|
| POST | `/auth/send-otp` | none | Send a 6-digit code by SMS. |
| POST | `/auth/verify-otp` | none | Verify the code, sign in, create the account on first use. |
| GET | `/auth/profile` | customer | Current customer. |
| PUT | `/auth/profile` | customer | Update `name`, `email`, `locale`. |
| POST | `/auth/logout` | customer | Revoke the current token. |

`POST /auth/send-otp`

```json
{ "phone": "01711223344" }
```

Accepts `01711223344`, `+8801711223344`, `8801711223344`, with spaces or dashes.

```json
{ "success": true, "message": "Verification code sent", "data": { "expires_in": 120 } }
```

The answer is the same whether or not the number already has an account. Limits: 3 codes per phone per 15 minutes. Errors: `VALIDATION_FAILED`, `OTP_RATE_LIMITED`.

`POST /auth/verify-otp`

```json
{ "phone": "01711223344", "code": "123456", "name": "Farhana", "device_name": "web" }
```

`name` is optional and only used when the account is created. `device_name` is optional (`web`, `android`, `ios`).

```json
{
  "success": true,
  "message": "Signed in",
  "data": {
    "token": "1|R6q4FYHa...",
    "token_type": "Bearer",
    "expires_at": "2027-01-25T15:44:42+00:00",
    "is_new_customer": true,
    "customer": {
      "id": "01M8C8FJRNPJPCK1A4D7E8YJX9",
      "phone": "01711223344",
      "name": "Farhana",
      "email": null,
      "locale": "bn",
      "phone_verified": true
    }
  }
}
```

A code works once, for 120 seconds, and is locked after 5 wrong attempts. Errors: `OTP_INVALID`, `ACCOUNT_UNAVAILABLE`.

Local development: with `OTP_FIXED_CODE=123456` in `.env` and `APP_ENV=local`, every code is `123456`; the SMS text is also written to `storage/logs/laravel.log`.

**Not implemented, by decision (ADR-010):** `/auth/register`, `/auth/login` (password), `/auth/refresh`, `/auth/forgot-password`, `/auth/reset-password` from SRS §8.3.

### 5.3 Staff authentication

| Method | Path | Auth | Purpose |
|---|---|---|---|
| POST | `/admin/auth/login` | none | `{ email, password, device_name? }`. Locks for 5 minutes after 5 failures. |
| GET | `/admin/auth/me` | staff | Current staff member with roles and permissions. |
| POST | `/admin/auth/logout` | staff | Revoke the current token. |

```json
{
  "success": true,
  "message": "Signed in",
  "data": {
    "token": "2|4xUiINnX...",
    "token_type": "Bearer",
    "expires_at": "2026-11-27T03:44:42+00:00",
    "staff": {
      "id": 1,
      "name": "Shakil",
      "email": "shakil@example.com",
      "roles": ["order-manager"],
      "permissions": ["customers.view", "orders.cancel", "orders.manage", "orders.view", "returns.manage", "returns.view", "shipments.view"]
    }
  }
}
```

The admin UI uses `permissions` to hide what the user cannot do. Roles: `super-admin`, `admin`, `product-manager`, `inventory-manager`, `order-manager`, `accounts-manager`, `customer-support`, `delivery-manager`. The full permission list is `backend/app/Modules/Identity/Support/Permissions.php`.

### 5.4 Locations and delivery

| Method | Path | Auth | Purpose |
|---|---|---|---|
| GET | `/locations/divisions` | none | All 8 divisions. |
| GET | `/locations/districts?division_id=6` | none | Districts of a division. |
| GET | `/locations/upazilas?district_id=47` | none | Active upazilas and thanas of a district. |
| GET | `/delivery/zones` | none | Active zones with fee and ETA. |
| POST | `/delivery/calculate` | none | Delivery charge for an address. |

Location item:

```json
{ "id": 10001, "district_id": 47, "name_en": "Dhanmondi", "name_bn": "ধানমন্ডি", "type": "thana" }
```

`POST /delivery/calculate` with `{ "upazila_id": 10001 }`:

```json
{
  "success": true,
  "message": "OK",
  "data": {
    "zone": { "code": "inside_dhaka", "name_en": "Inside Dhaka", "name_bn": "ঢাকার ভিতরে" },
    "delivery_charge": { "amount": 6000, "currency": "BDT" },
    "eta_days": { "min": 1, "max": 2 },
    "cod_available": true
  }
}
```

Zone codes: `inside_dhaka`, `dhaka_suburbs`, `outside_dhaka`. Error: `LOCATION_NOT_SERVICEABLE`. This endpoint prices by zone only. Checkout's quote (§6.4) is authoritative once weight tiers and free-delivery rules exist; the response shape here will only gain fields.

### 5.5 Admin: delivery zones and audit log

| Method | Path | Permission | Purpose |
|---|---|---|---|
| GET | `/admin/delivery-zones` | `delivery-zones.view` | All zones including inactive. |
| PATCH | `/admin/delivery-zones/{id}` | `delivery-zones.manage` | Change `base_fee` (integer poisha), `eta_min_days`, `eta_max_days`, `cod_available`, `is_active`. Audited. |
| GET | `/admin/audit-logs?action=&page=&per_page=` | `audit-logs.view` | Paginated audit trail, newest first. |

### 5.6 Brands

| Method | Path | Auth | Purpose |
|---|---|---|---|
| GET | `/brands?page=&per_page=` | none | Active brands, paginated, by name. |
| GET | `/brands/{slug}` | none | One active brand. |
| GET | `/admin/brands?q=&is_active=&page=&per_page=` | `catalog.view` | All brands, newest first. |
| POST | `/admin/brands` | `catalog.manage` | `{ slug, name_en, name_bn, logo_path?, is_active? }`. `logo_path` is the `path` returned by `POST /admin/uploads` with `purpose=brand`. |
| GET | `/admin/brands/{id}` | `catalog.view` | |
| PATCH | `/admin/brands/{id}` | `catalog.manage` | Any subset of the fields. |
| DELETE | `/admin/brands/{id}` | `catalog.manage` | Soft delete. `BRAND_HAS_PRODUCTS` while a product uses it. |

```json
{ "id": 1, "slug": "sony", "name_en": "Sony", "name_bn": "সনি", "logo_url": "https://cdn.example.com/brands/sony.png", "is_active": true }
```

`logo_url` is `null` when no logo is set.

### 5.7 Categories

| Method | Path | Auth | Purpose |
|---|---|---|---|
| GET | `/categories` | none | The active tree, nested in `children`, sorted by `sort_order` then id. Not paginated. Cached under `catalog:categories:tree`, cleared on every category write. A category under an inactive parent is hidden. |
| GET | `/categories/{slug}` | none | One active category with `breadcrumb` (ancestors, root first, without itself) and its active `children`. 404 when it or any ancestor is inactive. |
| GET | `/admin/categories?q=&is_active=&parent_id=&page=&per_page=` | `catalog.view` | Flat paginated list ordered by depth, `sort_order`, id. |
| POST | `/admin/categories` | `catalog.manage` | `{ slug, name_en, name_bn, parent_id?, image_path?, banner_path?, sort_order?, is_active?, meta_title?, meta_description? }` |
| GET | `/admin/categories/{id}` | `catalog.view` | |
| PATCH | `/admin/categories/{id}` | `catalog.manage` | Any subset. Sending a different `parent_id` (or `null`) moves the subtree; `CATEGORY_INVALID_PARENT` if that would create a cycle. |
| PUT | `/admin/categories/reorder` | `catalog.manage` | `{ "items": [{ "id": 3, "sort_order": 0 }, ...] }` (1 to 500 items), applied in one transaction. |
| DELETE | `/admin/categories/{id}` | `catalog.manage` | Soft delete. `CATEGORY_HAS_CHILDREN` if it has subcategories; `CATEGORY_HAS_PRODUCTS` if a product lists it (primary or additional, any status). |

```json
{ "id": 14, "parent_id": 1, "slug": "headphones", "name_en": "Headphones", "name_bn": "হেডফোন", "image_url": null, "banner_url": null, "sort_order": 0, "is_active": true, "meta_title": null, "meta_description": null, "depth": 1, "path": "1/14" }
```

Tree node from `GET /categories`: `{ "id", "slug", "name_en", "name_bn", "image_url", "sort_order", "children": [ ...same shape ] }`.

There are no vendor endpoints: the single house vendor is seeded (ADR-016).

Every write is audited (`brand.created`, `brand.updated`, `brand.deleted`, `category.created`, `category.updated`, `category.deleted`, `category.reordered`). This is the shape `make:module-crud` produces for any model.

### 5.8 Admin: settings

| Method | Path | Permission | Purpose |
|---|---|---|---|
| GET | `/admin/settings` | `settings.view` | Every known setting with its current value and default. |
| PUT | `/admin/settings` | `settings.update` | Bulk update: `{ "settings": { "<key>": value, ... } }`. Only known keys; unknown keys and wrong types return `422`. Money is sent as integer poisha. Each changed key is audited (`setting.updated`). |

Keys, types and defaults (from CONTEXT §6): `free_delivery_threshold` money 200000, `cod_limit` money 1500000, `return_window_days` int 7, `cod_review_threshold` money 1000000 (ORD-07: a COD order with a total above it is flagged for manual review; not decided by the business, CONTEXT §6 #5), `vat_rate_bp` int 0 (basis points), `vat_inclusive` bool true (prices include VAT; CONTEXT §6 #4), `vat_bin` string (the seller's BIN for invoices), `cod_min_order` money 0 (COD refused below it; 0 = no minimum), `refund_delivery_charge_on_full_return` bool false (RET-03), `store_name` string, `store_phone`, `store_email`, `store_address` string (empty by default).

```json
{ "key": "free_delivery_threshold", "group": "shipping", "type": "money",
  "description": "Orders at or above this subtotal ship free (poisha).",
  "value": { "amount": 200000, "currency": "BDT" }, "default": { "amount": 200000, "currency": "BDT" } }
```

Backend code reads settings with `Settings::get('return_window_days')` (money returns a `Money`), never from the table.

---

### 5.9 Uploads

| Method | Path | Auth | Purpose |
|---|---|---|---|
| POST | `/admin/uploads` | `media.upload` (admin, product-manager, super-admin); 60/min | Staff image upload. `purpose`: `product`, `brand`, `category`, `banner`, `review`, `return`. |
| POST | `/uploads` | customer; 10/min | Customer image upload. `purpose`: `review`, `return` only. |

`multipart/form-data` with `file` and `purpose`. JPEG, PNG and WebP only, detected by content (SVG and renamed files are refused), at most `MEDIA_MAX_KB` (5120) and `MEDIA_MAX_WIDTH` x `MEDIA_MAX_HEIGHT` (6000 x 6000). The server re-encodes the image, which removes EXIF and GPS data, scales it down so the long edge is at most `MEDIA_MAX_EDGE` (2000 px; never up), and stores it under a random path with a thumbnail (`MEDIA_THUMBNAIL_EDGE`, 400 px) next to it at `{name}_thumb.{ext}`. `width` and `height` in the response describe the stored image. Errors: `VALIDATION_FAILED` (422), `FORBIDDEN`, `UNAUTHENTICATED`, `RATE_LIMITED`.

```json
{ "success": true, "message": "File uploaded", "data": {
  "id": "01JD...", "path": "product/2026/11/01jd....jpg", "url": "https://api.example.com/storage/media/product/2026/11/01jd....jpg",
  "width": 1200, "height": 800, "size": 183422, "mime": "image/jpeg" } }
```

Clients send `path` back in the owning request (e.g. a product's image); the owning module calls `Media::attach($path)`. Uploads never attached within 24 hours are deleted. Modules use `App\Platform\Media\Media`: `url($path)`, `thumbnailUrl($path)`, `thumbnailPath($path)`, `attach($paths)`, `delete($path, $private = false)` (removes the thumbnail too), `temporaryUrl($path)` (private `documents` disk, signed, 15 minutes), `pruneUnattached()`.

Disks (`config/filesystems.php`): `media` (public) and `documents` (private), local in development. For S3, set `MEDIA_DISK_DRIVER=s3` / `DOCUMENTS_DISK_DRIVER=s3` with the `MEDIA_AWS_*` / `DOCUMENTS_AWS_*` keys and `MEDIA_URL` (CDN) in `.env`, and `composer require league/flysystem-aws-s3-v3`. Run `php artisan storage:link` locally.


### 5.10 Admin: products, variants and attributes

| Method | Path | Permission | Purpose |
|---|---|---|---|
| GET | `/admin/products?q=&status=&category_id=&brand_id=&page=&per_page=` | `catalog.view` | Newest first. `q` matches names, slug and variant SKU; `category_id` includes the category's descendants and additional categories. |
| POST | `/admin/products` | `catalog.manage` | Create with nested variants, one transaction. |
| GET | `/admin/products/{id}` | `catalog.view` | |
| PATCH | `/admin/products/{id}` | `catalog.manage` | Any subset; `variants`, when sent, is the complete new list (below). |
| DELETE | `/admin/products/{id}` | `catalog.manage` | Soft delete. To hide a product but keep editing it, PATCH `status: "archived"`. |
| GET | `/admin/attributes?page=&per_page=` | `catalog.view` | With `values`, by id. |
| POST | `/admin/attributes` | `catalog.manage` | `{ code, name_en, name_bn, display_type?: "text"\|"swatch", values?: [{ value_en, value_bn, swatch_hex? }] }` |
| GET | `/admin/attributes/{id}` | `catalog.view` | |
| PATCH | `/admin/attributes/{id}` | `catalog.manage` | `{ code?, name_en?, name_bn?, display_type? }` |
| DELETE | `/admin/attributes/{id}` | `catalog.manage` | With its values. `ATTRIBUTE_IN_USE` if a variant uses one. |
| POST | `/admin/attributes/{id}/values` | `catalog.manage` | `{ value_en, value_bn, swatch_hex?, sort_order? }`; `value_en` unique within the attribute. Appended last by default. |
| PATCH | `/admin/attributes/{id}/values/{valueId}` | `catalog.manage` | Any subset. Past orders keep their snapshot label. |
| DELETE | `/admin/attributes/{id}/values/{valueId}` | `catalog.manage` | `ATTRIBUTE_IN_USE` if a variant uses it. |

Create request (money in integer poisha):

```json
{
  "slug": "galaxy-s24", "name_en": "Galaxy S24", "name_bn": "গ্যালাক্সি এস২৪",
  "category_id": 2, "additional_category_ids": [3], "brand_id": 1,
  "short_description_en": null, "short_description_bn": null, "description_en": null, "description_bn": null,
  "status": "draft", "is_featured": false, "cod_allowed": true, "weight_grams": 230,
  "meta_title": null, "meta_description": null,
  "variants": [
    { "sku": "S24-BLK-256", "regular_price": 18500000, "selling_price": 17299900, "purchase_cost": 15000000,
      "weight_grams": null, "is_default": true, "is_active": true, "attribute_value_ids": [1, 3] },
    { "sku": "S24-GRY-512", "regular_price": 20500000, "selling_price": 19499900, "attribute_value_ids": [2, 4] }
  ]
}
```

Required: `slug`, `name_en`, `name_bn`, `category_id`, and 1 to 100 `variants`, each with `sku` (`^[A-Za-z0-9][A-Za-z0-9._/-]*$`, max 64), `regular_price` and `selling_price`. `vendor_id` is never sent: products belong to the house vendor. `published_at` is set by the server the first time the status becomes `active`.

Update: any subset of the same fields. When `variants` is sent it is the complete list, in display order:

- an item with `id` changes that variant; fields it leaves out keep their value (`{ "id": 7, "selling_price": 16999900 }`);
- an item without `id` creates a variant (`sku`, `regular_price`, `selling_price` required);
- a live variant whose id is not listed is removed: soft-deleted, its SKU is never reused, its images stay in the gallery without a variant.

Rules over the final list: at least one variant; `selling_price <= regular_price` (also when only one of the two is sent); SKUs unique, case-insensitively, against every variant ever created; every variant uses the same attributes with one value each, and no two share a combination; exactly one default: the item flagged `is_default: true`, otherwise the current default if kept, otherwise the first. Sending `additional_category_ids` replaces the additional categories; changing `category_id` alone keeps the others.

Each changed variant price writes a `product_variant.price_changed` audit row with old and new `regular_price`, `selling_price` and `purchase_cost`; writes also record `product.created`, `product.updated` (with `variants_added` / `variants_removed` SKUs), `product.deleted`, `attribute.*` and `attribute_value.*`.

Response (`data`, admin only: it contains `purchase_cost`):

```json
{
  "id": 1, "vendor_id": 1, "slug": "galaxy-s24", "name_en": "Galaxy S24", "name_bn": "গ্যালাক্সি এস২৪",
  "short_description_en": null, "short_description_bn": null, "description_en": null, "description_bn": null,
  "status": "draft", "is_featured": false, "cod_allowed": true, "weight_grams": 230,
  "min_price": { "amount": 17299900, "currency": "BDT" }, "max_price": { "amount": 19499900, "currency": "BDT" },
  "rating": { "average": 0, "count": 0 }, "sold_count": 0, "meta_title": null, "meta_description": null,
  "published_at": null, "created_at": "2026-11-27T10:00:00+00:00", "updated_at": "2026-11-27T10:00:00+00:00",
  "brand": { "id": 1, "slug": "samsung", "name_en": "Samsung", "name_bn": "স্যামসাং" },
  "category": { "id": 2, "slug": "android", "name_en": "Android", "name_bn": "অ্যান্ড্রয়েড", "path": "1/2" },
  "additional_categories": [{ "id": 3, "slug": "audio", "name_en": "Audio", "name_bn": "অডিও" }],
  "variants": [{
    "id": 1, "sku": "S24-BLK-256",
    "regular_price": { "amount": 18500000, "currency": "BDT" }, "selling_price": { "amount": 17299900, "currency": "BDT" },
    "purchase_cost": { "amount": 15000000, "currency": "BDT" }, "discount_percent": 6,
    "weight_grams": null, "is_default": true, "is_active": true, "sort_order": 0,
    "attributes": [
      { "attribute_id": 1, "code": "color", "name_en": "Color", "name_bn": "রং", "display_type": "swatch",
        "value_id": 1, "value_en": "Black", "value_bn": "কালো", "swatch_hex": "#000000" },
      { "attribute_id": 2, "code": "storage", "name_en": "Storage", "name_bn": "স্টোরেজ", "display_type": "text",
        "value_id": 3, "value_en": "256GB", "value_bn": "২৫৬জিবি", "swatch_hex": null }
    ]
  }],
  "images": [{ "id": 1, "variant_id": null, "path": "product/2026/11/01jd....jpg",
    "url": "https://api.example.com/storage/media/product/2026/11/01jd....jpg",
    "thumbnail_url": "https://api.example.com/storage/media/product/2026/11/01jd..._thumb.jpg",
    "alt_en": "Front", "alt_bn": null, "sort_order": 0, "is_primary": true }]
}
```

`min_price` / `max_price` are the selling-price range of the active variants (null if none). `discount_percent` is whole percent, rounded down. The storefront's `color` / `size` / `storage` become `attributes` entries (`code` is the attribute code).

### 5.11 Admin: product images

| Method | Path | Permission | Purpose |
|---|---|---|---|
| POST | `/admin/products/{id}/images` | `catalog.manage` | `{ path, variant_id?, alt_en?, alt_bn? }`. Appended last. |
| PATCH | `/admin/products/{id}/images/{imageId}` | `catalog.manage` | `{ path?, variant_id?, alt_en?, alt_bn? }`. A new `path` replaces the file; the old file and its thumbnail are deleted after commit. |
| PUT | `/admin/products/{id}/images/reorder` | `catalog.manage` | `{ "ids": [5, 3, 4] }`: every image of the product exactly once. |
| DELETE | `/admin/products/{id}/images/{imageId}` | `catalog.manage` | Deletes the row, then the file and thumbnail. |

`path` is the `path` returned by `POST /admin/uploads` with `purpose=product`; any other string, an upload of another purpose, or a path another image already uses is `VALIDATION_FAILED`. Saving calls `Media::attach`, so the upload is not pruned. `variant_id` must be a live variant of the same product. An image id of another product is `404`. Every call returns the whole gallery in display order (`data` is the `images` array above); the first image is the primary one (`is_primary`), so set the primary by reordering. Writes are audited (`product_image.created`, `.updated`, `.deleted`, `.reordered`).

### 5.12 Public products

| Method | Path | Auth | Purpose |
|---|---|---|---|
| GET | `/products` | none | The storefront list: filters, sort, pagination, `facets`. |
| GET | `/products/search/suggest?q=` | none | Search-box suggestions: up to 8 products and 4 categories. Throttled 60 per minute. |
| GET | `/products/{slug}` | none | One product with variants, attribute matrix, gallery, breadcrumb. |

Visible means `status = active`, not deleted, and at least one active variant. Anything else is `404 NOT_FOUND` on the detail and absent from the list. Neither endpoint ever returns `purchase_cost`. Neither is cached in the API (Next.js and the CDN cache the pages).

**List query string** (all optional; an unknown `sort` is `VALIDATION_FAILED`):

| Param | Meaning |
|---|---|
| `category` | Category slug; includes every descendant category and products listed there as an additional category. An unknown or inactive slug gives an empty list. |
| `brand` | Brand slug; several with commas (`brand=sony,bose`). |
| `min_price`, `max_price` | Integer poisha. A product matches when its selling-price range (`min_price`..`max_price` of its active variants) overlaps the requested range. |
| `on_sale` | `1`: at least one active variant has `selling_price < regular_price`. |
| `featured` | `1`: only `is_featured` products. |
| `rating` | Minimum average rating, 0 to 5. |
| `attr[code]` | Attribute filter by `value_en`, e.g. `attr[color]=red` or `attr[color]=red,blue` (OR inside one attribute, AND across attributes). Matches products with an active variant holding that value. |
| `in_stock` | `1`: at least one live, active variant has available stock (`on_hand - reserved > 0` at the selling location). Reserved stock is not available. |
| `q` | Search text, max 100 characters. Matches both-language names, brand, category names and SKUs; every word must match (any order), and a word matches as a prefix (`sam` finds Samsung). Composes with every other filter, `sort`, pagination and `facets` (facets then describe the matching products). With `q` and no `sort`, results are best match first; an explicit `sort` wins. At most the 500 best matches are considered. See *Search* below. |
| `sort` | `popular` (default: featured first, then units sold), `newest` (first published), `price_asc`, `price_desc` (both by the lowest active-variant price), `rating`, `best_selling`. Ties break by id, newest first. |
| `page`, `per_page` | As in §1. |

**Search (CAT-07).** Engine: Laravel Scout, `database` driver by default (ADR-020). Only public products can match. No typo tolerance and no Bangla stemming: a misspelt word finds nothing, and a Bangla word matches only words that start with it (`ফোন` finds `ফোনের`, not `হেডফোন`). Words shorter than 3 characters (`tv`) and stop words are matched as a substring instead, which is slower on a very large catalogue but only runs when the indexed search finds nothing. Operators in `q` (`+ - * " ( ) @ < > ~`) are plain text.

**`GET /products/search/suggest?q=`** needs `q`: required, 2 to 100 characters (else `422 VALIDATION_FAILED`). Response `data`:

```json
{
  "products": [
    { "id": 1, "slug": "samsung-galaxy-s24", "name_en": "Samsung Galaxy S24", "name_bn": "স্যামসাং গ্যালাক্সি এস২৪",
      "thumbnail_url": "https://.../thumb.jpg", "selling_price": { "amount": 11000000, "currency": "BDT" },
      "max_price": { "amount": 12500000, "currency": "BDT" } }
  ],
  "categories": [ { "id": 3, "slug": "phones", "name_en": "Mobile Phones", "name_bn": "মোবাইল ফোন" } ]
}
```

`selling_price` is the cheapest active variant (a "from" price when `max_price` is higher). Categories are active ones whose name contains the text in either language. Products are best match first.

Card (`data[]`). The price is that of the cheapest active variant (ties: the default one), the same figure `min_price`/`price_*` use; `max_price` is the dearest, so a card shows "from" when it is larger than `selling_price`. `variant_id` is the variant the price belongs to (add-to-cart from a card). `in_stock` is true when any active variant has available stock (same rule as the `in_stock` filter). `flash_sale` is `null` until the flash-sale module exists. `rating.average` is the one non-money decimal in the API.

```json
{
  "id": 1, "slug": "sony-wh-1000xm5", "name_en": "Sony WH-1000XM5", "name_bn": "সনি ডব্লিউএইচ-১০০০এক্সএম৫",
  "brand": { "slug": "sony", "name_en": "Sony", "name_bn": "সনি" },
  "category": { "slug": "audio", "name_en": "Audio", "name_bn": "অডিও" },
  "image": "https://api.example.com/storage/media/product/2026/11/01jd....jpg",
  "thumbnail_url": "https://api.example.com/storage/media/product/2026/11/01jd..._thumb.jpg",
  "variant_id": 7,
  "regular_price": { "amount": 4200000, "currency": "BDT" },
  "selling_price": { "amount": 3699000, "currency": "BDT" },
  "max_price": { "amount": 3999000, "currency": "BDT" },
  "discount_percent": 11, "in_stock": true, "is_featured": true,
  "rating": { "average": 4.7, "count": 128 },
  "flash_sale": null
}
```

`image` and `thumbnail_url` are `null` for a product without images; `brand` is `null` without a brand.

The response carries `meta` (§1) and a top-level `facets` object, computed over the products matching the filters, except that each facet ignores the filter it offers (so the brand facet still lists the other brands after `brand=sony`):

```json
"facets": {
  "brands": [{ "id": 1, "slug": "sony", "name_en": "Sony", "name_bn": "সনি", "count": 12 }],
  "price": { "min": { "amount": 99000, "currency": "BDT" }, "max": { "amount": 4500000, "currency": "BDT" } },
  "attributes": [{
    "code": "color", "name_en": "Color", "name_bn": "রং", "display_type": "swatch",
    "values": [{ "id": 1, "value_en": "Black", "value_bn": "কালো", "swatch_hex": "#000000", "count": 9 }]
  }],
  "categories": [{ "id": 2, "slug": "phones", "name_en": "Phones", "name_bn": "ফোন", "count": 8 }]
}
```

`categories` are the active children of the requested `category` (top-level categories when none), each counting the matching products in its whole subtree; children with no match are left out. `price.min`/`max` are `null` when nothing matches. Counting an attribute value counts products, not variants.

**Detail** (`GET /products/{slug}`):

```json
{
  "id": 1, "slug": "galaxy-s24", "name_en": "Galaxy S24", "name_bn": "গ্যালাক্সি এস২৪",
  "short_description_en": null, "short_description_bn": null, "description_en": "...", "description_bn": null,
  "is_featured": false, "cod_allowed": true, "weight_grams": 230,
  "min_price": { "amount": 17299900, "currency": "BDT" }, "max_price": { "amount": 19499900, "currency": "BDT" },
  "rating": { "average": 0, "count": 0 }, "published_at": "2026-11-27T10:00:00+00:00",
  "meta_title": null, "meta_description": null,
  "brand": { "id": 1, "slug": "samsung", "name_en": "Samsung", "name_bn": "স্যামসাং" },
  "category": { "id": 2, "slug": "android", "name_en": "Android", "name_bn": "অ্যান্ড্রয়েড" },
  "breadcrumb": [{ "id": 1, "slug": "phones", "name_en": "Phones", "name_bn": "ফোন" }, { "id": 2, "slug": "android", "name_en": "Android", "name_bn": "অ্যান্ড্রয়েড" }],
  "attributes": [{
    "id": 1, "code": "color", "name_en": "Color", "name_bn": "রং", "display_type": "swatch",
    "values": [{ "id": 1, "value_en": "Black", "value_bn": "কালো", "swatch_hex": "#000000" }]
  }],
  "variants": [{
    "id": 1, "sku": "S24-BLK-256",
    "regular_price": { "amount": 18500000, "currency": "BDT" }, "selling_price": { "amount": 17299900, "currency": "BDT" },
    "discount_percent": 6, "is_default": true, "is_active": true,
    "attribute_value_ids": [1, 3],
    "availability": { "in_stock": true, "quantity": 7 }
  }],
  "images": [{ "id": 1, "variant_id": null, "path": "product/2026/11/01jd....jpg", "url": "https://...", "thumbnail_url": "https://...",
    "alt_en": "Front", "alt_bn": null, "sort_order": 0, "is_primary": true }]
}
```

- `attributes` lists each option with only the values some variant uses, in the configured order; a variant's `attribute_value_ids` pick one value per attribute. The client disables combinations that no variant offers.
- `variants` contains every live variant. An inactive one has `is_active: false` and `availability.in_stock: false`: show it greyed out or hide it, do not sell it.
- `availability.quantity` is the available stock (`on_hand - reserved`), `in_stock` is `quantity > 0`. An inactive variant is always `{ "in_stock": false, "quantity": 0 }`. The value is live at the time of the request; the cart and place-order check again (`OUT_OF_STOCK`).
- `images` is the whole gallery; an image with a `variant_id` belongs to that variant (switch the gallery when the variant changes), the first image is primary.
- `breadcrumb` is root first and ends with the primary category. `meta_title` / `meta_description` are `null` when unset: fall back to the name and short description.
- `rating` comes from the stored `rating_avg` / `rating_count` (written by Engagement later), so it is `0` / `0` today.

### 5.13 Admin: inventory

All under `/admin`, staff token. `{variantId}` is the numeric variant id (the `id` in a product's `variants`). Stock is at the single `MAIN` location.

| Method | Path | Permission | Purpose |
|---|---|---|---|
| GET | `/admin/inventory?q=&low_stock=&out_of_stock=&page=&per_page=` | `inventory.view` | One row per live variant, by variant id. `q` matches SKU and product name (English or Bangla). `low_stock=1`: the variant has its own threshold and `available <= threshold`. `out_of_stock=1`: `available <= 0`. Filters combine. |
| POST | `/admin/inventory/{variantId}/restock` | `inventory.adjust` | `{ quantity: 1.., reason: "purchase"\|"opening", note?: string(500) }`. Needs `Idempotency-Key`. Returns the new level. Audited `inventory.restocked`. |
| POST | `/admin/inventory/{variantId}/adjust` | `inventory.adjust` | `{ delta: non-zero int, reason: string(3..500) }`. Needs `Idempotency-Key`. A decrease may not go below `reserved` (`409 OUT_OF_STOCK`, `errors.lines[0].available`). Returns the new level. Audited `inventory.adjusted`. |
| PATCH | `/admin/inventory/{variantId}` | `inventory.adjust` | `{ low_stock_threshold: int >= 0 \| null }` (required key; null clears it). Audited `inventory.threshold_changed`. |
| GET | `/admin/inventory/{variantId}/movements?page=&per_page=` | `inventory.view` | The variant's ledger, newest first. `404` if the variant has no stock record. |

Restock, adjust and threshold changes are refused with `404 NOT_FOUND` for a removed or unknown variant and `409 VARIANT_NOT_STOCKABLE` when the product is deleted. Draft, archived and inactive items can be stocked.

List row:

```json
{ "variant_id": 12, "sku": "TSH-RED-L", "product_id": 4, "product_name_en": "Cotton T-shirt", "product_name_bn": "সুতির টি-শার্ট",
  "variant_label_en": "Red / L", "variant_label_bn": "লাল / L", "thumbnail_url": "https://api.example.com/storage/media/product/2026/11/01jd..._thumb.jpg",
  "on_hand": 10, "reserved": 4, "available": 6, "low_stock_threshold": 6, "is_low_stock": true, "is_out_of_stock": false }
```

`thumbnail_url` is null without an image; `low_stock_threshold` null means no own threshold (the store default arrives with INV-06, until then such a variant is never flagged low). Restock and adjust return `data`: `{ "variant_id": 12, "on_hand": 12, "reserved": 4, "available": 8 }`. PATCH returns `{ "variant_id": 12, "low_stock_threshold": 6 }`.

Movement row (`staff_id` only: Identity has no staff-name contract yet):

```json
{ "id": 91, "type": "adjustment", "on_hand_delta": -1, "reserved_delta": 0, "on_hand_after": 6, "reserved_after": 0,
  "reference_type": null, "reference_id": null, "staff_id": 3, "note": "Broken", "created_at": "2026-11-27T10:15:00+00:00" }
```

`type` is one of `opening, purchase, reserve, release, sale, return, damage, adjustment`. `DELETE /admin/products/{id}` is refused with `VARIANT_HAS_STOCK` while any variant has stock on hand or reserved.

---

### 5.14 Cart

Open to guests (`X-Guest-Token`) and customers (`Authorization: Bearer`). A signed-in customer always gets their own cart; their guest header is ignored (except on merge). A request with a Bearer token that is not valid is `401`, never a guest cart. The cart is created on the first write; reads of a cart that does not exist answer an empty cart. One customer or guest token can never read another's cart: the owner comes only from the token. Line ids are numeric ids scoped to the caller's cart.

| Method | Path | Body | Notes |
|---|---|---|---|
| GET | `/cart` | | Reprices, never creates. |
| POST | `/cart/items` | `variant_id`, `quantity` (1 to 10) | Adds to the existing line of that variant (one line per variant, race-safe). The price shown now becomes the line's baseline. |
| PUT | `/cart/items/{id}` | `quantity` (1 to 10) | Sets the quantity. `404 NOT_FOUND` if the line is not yours. |
| DELETE | `/cart/items/{id}` | | Idempotent. |
| DELETE | `/cart` | | Removes every line and the coupon. |
| POST | `/cart/coupon` | `code` | Stored upper-cased when Promotions accepts it for the cart as it is now; otherwise `422 COUPON_*` (§4) and the cart is unchanged. Replaces a coupon already applied. Applying takes no use: the use is taken at place-order. |
| DELETE | `/cart/coupon` | | Idempotent. |
| POST | `/cart/merge` | | `auth:customer` + `X-Guest-Token`. Call once right after sign-in; safe to repeat. |

Writes are limited to 60 per minute per owner (`429 RATE_LIMITED`). Every endpoint answers the whole repriced cart (`data`):

```json
{
  "items": [{
    "id": 12, "variant_id": 55, "product_id": 9, "product_slug": "wireless-earbuds", "sku": "WE-BLK",
    "name_en": "Wireless Earbuds", "name_bn": "ওয়্যারলেস ইয়ারবাড",
    "variant_label_en": "Midnight Black", "variant_label_bn": "মধ্যরাত কালো",
    "image": "https://.../products/a.jpg", "thumbnail_url": "https://.../products/a_thumb.jpg",
    "quantity": 2, "requested_quantity": 4, "max_quantity": 2, "in_stock": true,
    "unit_price": {"amount": 90000, "currency": "BDT"},
    "previous_unit_price": {"amount": 100000, "currency": "BDT"},
    "line_total": {"amount": 180000, "currency": "BDT"},
    "price_changed": true, "quantity_adjusted": true
  }],
  "coupon": { "code": "EID10", "valid": true, "error_code": null, "discount": {"amount": 18000, "currency": "BDT"}, "message": null, "free_delivery": false },
  "subtotal": {"amount": 180000, "currency": "BDT"},
  "discount_total": {"amount": 18000, "currency": "BDT"},
  "total": {"amount": 162000, "currency": "BDT"},
  "item_count": 2,
  "notices": [{ "code": "ITEM_REMOVED", "variant_id": 61, "name_en": "Phone Case", "name_bn": "ফোন কেস", "reason": "variant_inactive" }]
}
```

- Prices always come live from Catalog (flash price included). `price_changed` is true when the live price differs from the price when the line was added or last written; `previous_unit_price` then holds the old one (`null` otherwise).
- `quantity` is what can be bought now: `min(requested_quantity, available stock, 10)`. `quantity_adjusted` is true when it is below `requested_quantity`; the request is kept, so the quantity returns if stock does. A sold-out line stays with `quantity: 0`, `in_stock: false` and counts for nothing in `subtotal` and `item_count`. `max_quantity` is the most the stepper should allow. The cart never reserves stock (ADR-013).
- A line that can no longer be bought (variant inactive or removed, product draft, archived or deleted) is deleted and reported once in `notices` with `reason` `variant_inactive`, `product_not_active`, `product_deleted` or `variant_removed` (names are `null` for the last).
- `coupon` is `null` without a code. The coupon is judged again on every response, so a cart that changed (a line removed, below the minimum spend) or a coupon that expired or ran out shows `valid: false`, `error_code` (a `COUPON_*` code of §4), a zero `discount` and `message` saying why; the cart itself never fails because of it, and the code stays until the customer removes it (it applies again if the cart changes back). `free_delivery: true` for a free-delivery coupon (its `discount` is 0; Checkout waives the fee). A guest's per-customer and first-order rules are judged at place-order, when the phone is known. `discount_total` never exceeds `subtotal`. Delivery charge and tax are not here: Checkout adds them. `total = subtotal - discount_total`.
- `variant_label_*` is empty for a product without options.

### 5.15 Wishlist

Customer only (`auth:customer`, `401` otherwise). Every endpoint answers `data: { "items": [...], "count": n }`, newest first; each item is `{ "product_id", "added_at", "product": <the card of GET /products> }`. Products that stopped being visible (draft, archived, deleted, no active variant) are left out of the list but stay stored.

| Method | Path | Body | Notes |
|---|---|---|---|
| GET | `/wishlist` | | |
| POST | `/wishlist/items` | `product_id` | Idempotent (one row per customer and product). `409 PRODUCT_UNAVAILABLE` if the product is not on sale; `422 WISHLIST_FULL` at 200. |
| DELETE | `/wishlist/items/{product_id}` | | Idempotent; only touches the caller's own entry. |

### 5.16 Checkout and payment methods

Open to guests (`X-Guest-Token`) and customers (`Authorization: Bearer`), resolved exactly like the cart (§5.14): the lines and the coupon always come from the caller's own cart, never from the body (ADR-014). An invalid Bearer token is `401`. Money is integer poisha.

| Method | Path | Body / query | Notes |
|---|---|---|---|
| POST | `/checkout/calculate` | `{ upazila_id, payment_method }` | The authoritative quote. Reads, never writes (except dropping cart lines that became unsellable, as every cart read does). `payment_method` is one of `cod`, `bkash`, `nagad`, `card` (validation only: the quote is the same for all today). |
| GET | `/payment/methods?upazila_id=` | | Every method with `available` and `reason`. |
| POST ⟳ | `/checkout/place-order` | see below | `Idempotency-Key` required. 20 per minute per customer / guest token / IP. `201` with the order and payment. |

How the quote is computed (`Checkout\Support\QuoteCalculator`, one pure class):

- Lines are the cart's buyable lines (`quantity > 0`, already clamped to available stock and the per-line limit). `line_total = unit_price x quantity`; `subtotal = sum(line_total)`.
- `discount_total` comes from Promotions (`DiscountCalculator`, §5.20), at most the subtotal of the eligible lines, spread over those lines in proportion (`lines[].discount_amount`, largest remainder so the shares add up exactly). Eligible = every line, or for a coupon scoped to products or categories only the lines in scope; the other lines get 0. So `sum(lines[].discount_amount) = discount_total` always.
- `delivery_charge` is the zone fee of the upazila (Geo), or 0 when `subtotal >= free_delivery_threshold` (setting, ৳2,000 by default; compared with the subtotal **before** discount, as the setting describes) or the coupon gives free delivery. `free_delivery.reason` is `threshold` or `coupon`.
- VAT (decided as a setting, CONTEXT §6 #4): per line, `taxable = line_total - discount_amount`; not charged on delivery. With `vat_inclusive` on (the default: Bangladeshi retail prices include VAT) `tax_amount = round_half_up(taxable x vat_rate_bp / (10000 + vat_rate_bp))`, the VAT **contained** in the price; with it off `tax_amount = round_half_up(taxable x vat_rate_bp / 10000)`, added on top. `tax_total = sum(lines[].tax_amount)`. `vat_rate_bp` is 0 by default, so the tax is 0 until the owner sets a rate. The quote returns `tax_inclusive` and `vat_rate_bp` so the invoice prints "VAT (included)" or "VAT".
- `grand_total = subtotal - discount_total + delivery_charge + (tax_inclusive ? 0 : tax_total)`.
- COD is refused, in this order, when the zone has no COD (`zone_not_supported`), a product does not allow it (`product_not_eligible`, the Catalog `cod_allowed` flag), `grand_total > cod_limit` (setting, ৳15,000; `order_value_above_limit`), or `grand_total < cod_min_order` (setting, 0 = no minimum; `order_value_below_minimum`). `cod.min_order` is returned next to `cod.limit`.

`POST /checkout/calculate` `{ "upazila_id": 10001, "payment_method": "cod" }`, response `200` (`data`):

```json
{
  "payment_method": "cod",
  "lines": [{
    "variant_id": 1, "product_id": 1, "product_slug": "stocked", "sku": "STOCKED-0",
    "name_en": "Stocked stocked", "name_bn": "স্টক stocked", "variant_label_en": "V0", "variant_label_bn": "ভি0",
    "image": null, "thumbnail_url": null, "quantity": 1,
    "unit_price": {"amount": 100000, "currency": "BDT"}, "line_total": {"amount": 100000, "currency": "BDT"},
    "discount_amount": {"amount": 0, "currency": "BDT"}, "tax_amount": {"amount": 0, "currency": "BDT"}
  }],
  "item_count": 1,
  "subtotal": {"amount": 100000, "currency": "BDT"},
  "discount_total": {"amount": 0, "currency": "BDT"},
  "delivery_charge": {"amount": 6000, "currency": "BDT"},
  "tax_total": {"amount": 0, "currency": "BDT"}, "tax_inclusive": true, "vat_rate_bp": 0,
  "grand_total": {"amount": 106000, "currency": "BDT"},
  "free_delivery": { "applied": false, "reason": null, "threshold": {"amount": 200000, "currency": "BDT"} },
  "delivery": {
    "upazila_id": 10001,
    "zone": { "code": "inside_dhaka", "name_en": "Inside Dhaka", "name_bn": "ঢাকার ভিতরে" },
    "base_fee": {"amount": 6000, "currency": "BDT"},
    "eta_days": { "min": 1, "max": 2 }
  },
  "coupon": null,
  "cod": { "available": true, "reasons": [], "limit": {"amount": 1500000, "currency": "BDT"}, "min_order": {"amount": 0, "currency": "BDT"} }
}
```

`coupon`, when the cart has one: `{ "code": "EID10", "valid": true, "error_code": null, "message": null, "discount": {"amount": 33333, "currency": "BDT"}, "free_delivery": false }` (`discount` = `discount_total`; `free_delivery` true when this coupon made delivery free). A coupon that no longer applies is `valid: false` with its `error_code` and the quote is at full price. For a signed-in customer the per-customer and first-order rules are judged with the account phone. Errors: `CART_EMPTY`, `LOCATION_NOT_SERVICEABLE`, `VALIDATION_FAILED`.

`GET /payment/methods?upazila_id=10001`, response `200` (`data`). `reason` is null when available, `method_disabled` when the method is switched off or has no provider driver (every online method today), else the first COD reason above. Same errors as calculate.

```json
{
  "methods": [
    { "code": "cod", "name_en": "Cash on Delivery", "name_bn": "ক্যাশ অন ডেলিভারি", "online": false, "available": true, "reason": null },
    { "code": "bkash", "name_en": "bKash", "name_bn": "বিকাশ", "online": true, "available": false, "reason": "method_disabled" },
    { "code": "nagad", "name_en": "Nagad", "name_bn": "নগদ", "online": true, "available": false, "reason": "method_disabled" },
    { "code": "card", "name_en": "Card", "name_bn": "কার্ড", "online": true, "available": false, "reason": "method_disabled" }
  ],
  "grand_total": {"amount": 106000, "currency": "BDT"},
  "cod_limit": {"amount": 1500000, "currency": "BDT"}
}
```

`POST /checkout/place-order` with `Idempotency-Key: <uuid>`:

```json
{
  "customer": { "name": "Tanvir Ahmed", "phone": "01822334455", "email": null },
  "address": { "upazila_id": 10001, "address_line": "Road 7, House 12", "landmark": "Near the mosque",
               "recipient_name": "Tanvir Ahmed", "phone": "01822334455" },
  "payment_method": "cod",
  "expected_total": { "amount": 106000, "currency": "BDT" },
  "note": "Call before coming",
  "channel": "web",
  "create_account": false
}
```

| Field | Rule |
|---|---|
| `customer.name` | required, max 150. A signed-in customer may omit it: the account name is used. |
| `customer.phone` | required, a Bangladeshi mobile number (stored as `8801XXXXXXXXX`). A signed-in customer may omit it: the account phone is used. |
| `customer.email` | optional email. |
| `address.upazila_id` | required; division and district are taken from it (Geo) and frozen with their names in both languages. |
| `address.address_line` | required, 5 to 500. `address.landmark` optional, max 255. |
| `address.recipient_name`, `address.phone` | optional; default to the customer's name and phone. |
| `payment_method` | `cod` today; the others validate but are refused with `PAYMENT_METHOD_UNAVAILABLE`. |
| `expected_total` | the `grand_total` the customer saw, integer poisha, currency `BDT`. |
| `note` | optional, max 500. `channel` optional: `web` (default), `android`, `ios`. `create_account` accepted and ignored (CHK-05). |

What happens, in one database transaction (APP_FLOW §8): lock and reprice the cart, coupon, delivery area and fee, COD check, compare with `expected_total`, reserve every line (ascending variant id; COD reservations do not expire), write the order (items, address, vendor order, history), take the coupon use (§5.20: conditional `used_count + 1`, per-phone limit, redemption row; losing the race fails the order with `COUPON_USAGE_LIMIT` / `COUPON_CUSTOMER_LIMIT` and rolls everything back), write the payment (COD: `pending`, no gateway), empty the cart (lines and coupon). After commit: `OrderPlaced` and the copy of each item's image. COD orders start `pending_confirmation`. A retry with the same key replays the first response (`Idempotent-Replayed: true`) and creates nothing (and after a failure that came once the order had committed, the retry returns that order: §5.17); two requests on the same cart at once with different keys place one order (the second gets `CART_EMPTY`).

Response `201`:

```json
{
  "success": true,
  "message": "Order placed",
  "data": {
    "order": {
      "id": "01M8DZZMPH3HHZVW854ZKFTR0G", "order_number": "ORD-KPXAE2NN",
      "status": "pending_confirmation", "display_status": "Pending Confirmation",
      "grand_total": {"amount": 106000, "currency": "BDT"}, "placed_at": "2026-11-27T07:54:40+00:00"
    },
    "payment": {
      "id": "01M8DZZMPH3HHZVW854ZKFTR0H", "method": "cod", "status": "pending",
      "amount": {"amount": 106000, "currency": "BDT"}, "redirect_url": null
    }
  }
}
```

Errors: `VALIDATION_FAILED`, `IDEMPOTENCY_KEY_REQUIRED` (400), `IDEMPOTENCY_KEY_REUSED`, `IDEMPOTENCY_IN_PROGRESS`, `CART_EMPTY`, `LOCATION_NOT_SERVICEABLE`, `PAYMENT_METHOD_UNAVAILABLE`, `COD_NOT_AVAILABLE`, `COUPON_*`, `CHECKOUT_TOTAL_CHANGED` (409), `OUT_OF_STOCK` (409), `RATE_LIMITED`. Example of the total-changed body (abridged; `errors.quote` is the full quote):

```json
{ "success": false, "message": "The total has changed. Please review your order.", "code": "CHECKOUT_TOTAL_CHANGED",
  "errors": { "expected_total": {"amount": 100000, "currency": "BDT"},
              "quote": { "grand_total": {"amount": 106000, "currency": "BDT"}, "lines": ["..."], "cod": {"available": true, "reasons": [], "limit": {"amount": 1500000, "currency": "BDT"}} } } }
```

```json
{ "success": false, "message": "Cash on delivery is not available for this order.", "code": "COD_NOT_AVAILABLE",
  "errors": { "reasons": ["order_value_above_limit"], "cod_limit": {"amount": 100000, "currency": "BDT"} } }
```

### 5.17 Orders (customer and admin)

An order is addressed by its `id`, a ULID (`public_id`), never a number. Money is `{ "amount": poisha, "currency": "BDT" }`. Customer responses never carry `purchase_cost`, internal notes, staff ids or audit data. `display_status` is one of the 12 labels (APP_FLOW §7.5), computed on the server from the history of the four machines; `timeline[]` has one entry each time it changes.

**Customer and guest** (`auth:customer`, except where noted)

| Method | Path | Auth | Body / query | Notes |
|---|---|---|---|---|
| GET | `/orders` | customer | `page`, `per_page` (default 20, max 100) | Own orders, newest first. `{ data: [OrderSummary], meta }`. |
| GET | `/orders/{id}` | customer | | The full order. `404 NOT_FOUND` when it is not the caller's (a guest order is not theirs until the phone is verified, ORD-09). |
| POST | `/orders/track` | none | `{ order_number, phone }` | Guest tracking: the full order. Throttled to 10 per minute per IP. A wrong number, a wrong phone and a malformed phone all return the same `404 NOT_FOUND` "No order matches those details.". The number is case-insensitive; the phone is accepted as `01822334455`, `+8801822334455`, `8801822334455`. |
| POST ⟳ | `/orders/{id}/cancel` | customer | `{ reason }` (3 to 500) | Cancel before dispatch. `Idempotency-Key` required. Returns the full order (now `cancelled`). |
| POST ⟳ | `/orders/cancel` | none | `{ order_number, phone, reason }` | The guest version of cancel, same proof and the same generic `404` as tracking; same 10 per minute per IP limit; `Idempotency-Key` required. |

Cancellation (one server-side Action for the customer, the guest and the admin): in one transaction it moves the order to `cancelled` (history row with the actor and the reason, `cancelled_at`, `cancel_reason`, audit row), gives the stock back (every active reservation of the order, exactly once), moves a `pending` or `initiated` payment to `cancelled`, and emits `OrderCancelled` after commit. Cancelling an already cancelled order returns `200` with the order and changes nothing, so a retry is always safe. Allowed from `pending_payment`, `pending_confirmation`, `confirmed` and `processing` while no parcel has been handed to the courier: once a shipment is `picked_up` (or later) the cancel is `409 ORDER_NOT_CANCELLABLE` with `errors.reason = "dispatched"`, and so is a `completed` order. A shipment not yet picked up (`pending`, `pickup_requested`) is cancelled in the same transaction, after the order (so the timeline goes straight to `Cancelled`). The shipment rows are locked for the check, so a pickup cannot slip in between. `can_cancel` reflects both rules. A `paid` payment is left as it is: the refund flow (PAY-05) listens to `OrderCancelled`.

`OrderSummary` (list row), `GET /orders` `data[]`:

```json
{
  "id": "01M8E0ZK5W2R8H3V1N6Q4T7YBD", "order_number": "ORD-KPXAE2NN",
  "status": "pending_confirmation", "display_status": "Pending Confirmation",
  "payment_method": "cod", "payment_status": "pending",
  "grand_total": {"amount": 106000, "currency": "BDT"}, "item_count": 1,
  "items": [{ "sku": "STOCKED-0", "name_en": "Stocked stocked", "name_bn": "স্টক stocked", "variant_label_en": "V0", "variant_label_bn": "ভি0",
              "thumbnail_url": null, "quantity": 1 }],
  "placed_at": "2026-11-27T08:10:00+00:00", "can_cancel": true
}
```

`Order` (detail), `GET /orders/{id}`, `POST /orders/track` and the cancel responses `data`:

```json
{
  "id": "01M8E0ZK5W2R8H3V1N6Q4T7YBD", "order_number": "ORD-KPXAE2NN",
  "status": "pending_confirmation", "display_status": "Pending Confirmation",
  "payment_method": "cod", "payment_status": "pending",
  "customer": { "name": "Tanvir Ahmed", "phone": "8801822334455", "email": null },
  "items": [{
    "id": 31, "product_id": 1, "variant_id": 1, "sku": "STOCKED-0",
    "name_en": "Stocked stocked", "name_bn": "স্টক stocked", "variant_label_en": "V0", "variant_label_bn": "ভি0",
    "image": null, "thumbnail_url": null, "quantity": 1,
    "unit_price": {"amount": 100000, "currency": "BDT"}, "discount_amount": {"amount": 0, "currency": "BDT"},
    "tax_amount": {"amount": 0, "currency": "BDT"}, "line_total": {"amount": 100000, "currency": "BDT"}
  }],
  "item_count": 1,
  "address": {
    "recipient_name": "Tanvir Ahmed", "phone": "8801822334455",
    "division": { "id": 3, "name_en": "Dhaka", "name_bn": "ঢাকা" },
    "district": { "id": 18, "name_en": "Dhaka", "name_bn": "ঢাকা" },
    "upazila":  { "id": 10001, "name_en": "Dhanmondi", "name_bn": "ধানমন্ডি" },
    "address_line": "Road 7, House 12", "landmark": "Near the mosque"
  },
  "subtotal": {"amount": 100000, "currency": "BDT"}, "discount_total": {"amount": 0, "currency": "BDT"},
  "delivery_charge": {"amount": 6000, "currency": "BDT"}, "tax_total": {"amount": 0, "currency": "BDT"},
  "tax_inclusive": true, "vat_rate_bp": 0, "grand_total": {"amount": 106000, "currency": "BDT"},
  "coupon_code": null, "delivery_zone_code": "inside_dhaka", "note": "Call before coming",
  "payment": { "id": "01M8E0ZK5W2R8H3V1N6Q4T7YBE", "method": "cod", "status": "pending", "amount": {"amount": 106000, "currency": "BDT"}, "redirect_url": null },
  "shipments": [],
  "timeline": [{ "display_status": "Pending Confirmation", "occurred_at": "2026-11-27T08:10:00+00:00", "note": "Order placed" }],
  "placed_at": "2026-11-27T08:10:00+00:00", "confirmed_at": null, "cancelled_at": null, "cancel_reason": null,
  "can_cancel": true,
  "return_eligible_until": null
}

**Added with RET-01 / PAY-08** on the order detail (customer and admin): `tax_inclusive` and `vat_rate_bp` (frozen at placement; a past order never reads the live setting), `return_eligible_until` (delivery time + `return_window_days`, ISO 8601; null while nothing is delivered), and per item `returnable_quantity` (units that can still be returned now; 0 when not delivered or the window has closed). The admin detail also has `refunds: [RefundView]` (shape in §5.27). `payment_status` becomes `partially_refunded` / `refunded` as refunds complete; `display_status` is `Returned` once a return is `received` or `refunded`, and `Refunded` once the payment is fully refunded.
```

(The ids above are illustrative.) After cancelling, `status` is `cancelled`, `display_status` `Cancelled`, `payment.status` `cancelled`, `cancel_reason` the reason, `can_cancel` false, and `timeline` gains `{ "display_status": "Cancelled", ..., "note": "<reason>" }`. `shipments` lists the order's parcels, oldest first (`[]` until one is booked; shape in §5.19). The cancel response `message` is "Order cancelled".

Cancel request and the generic guest failure:

```json
POST /orders/01M8E0ZK5W2R8H3V1N6Q4T7YBD/cancel   Idempotency-Key: 6f1c...
{ "reason": "Ordered by mistake" }

POST /orders/track   { "order_number": "ORD-KPXAE2NN", "phone": "01999999999" }
{ "success": false, "message": "No order matches those details.", "code": "NOT_FOUND" }
```

Errors: `VALIDATION_FAILED`, `UNAUTHENTICATED` (401), `NOT_FOUND`, `ORDER_NOT_CANCELLABLE`, `IDEMPOTENCY_KEY_REQUIRED`, `RATE_LIMITED`.

**Admin** (`/admin/...`, `auth:staff`)

| Method | Path | Permission | Notes |
|---|---|---|---|
| GET | `/admin/orders` | `orders.view` | Paginated (`page`, `per_page`), newest first. Filters (all optional, combinable): `status` (an order status), `payment_status` (`pending`, `initiated`, `processing`, `paid`, `failed`, `cancelled`, `partially_refunded`, `refunded`), `payment_method` (`cod`, `bkash`, ...), `zone` (delivery zone code, e.g. `inside_dhaka`), `date_from`, `date_to` (`YYYY-MM-DD`, on the placed date, inclusive), `q` (order number prefix, customer name contains, phone digits contain), `needs_review` (`1` = only orders flagged by the COD risk check and not yet reviewed, ORD-07). An unknown `status` or `payment_status` is `422`. Each row also carries `needs_review` (bool) and `risk_reasons` (list of reason codes while it needs review, else `[]`). |
| GET | `/admin/orders/{id}` | `orders.view` | The order with history, notes, payment, shipments, `needs_review` and `risk` (ORD-07, see §5.25; `null` for an order that is not COD). |
| POST | `/admin/orders/{id}/confirm` | `orders.manage` | `{ note? }`. Only from `pending_confirmation`. |
| POST | `/admin/orders/{id}/process` | `orders.manage` | `{ note? }`. Only from `confirmed`. |
| POST | `/admin/orders/{id}/cancel` | `orders.cancel` | `{ reason }`. Same cancellation as the customer's; idempotent. No `Idempotency-Key` needed (a repeat is a no-op). |
| POST | `/admin/orders/{id}/risk/clear` | `orders.manage` | `{ note? }` (max 500). Marks a flagged order as reviewed (§5.25). `409 RISK_REVIEW_NOT_PENDING` when nothing is waiting. Does not change the order's status. |
| POST | `/admin/orders/{id}/notes` | `orders.manage` | `{ body }` (1 to 2000). `201`, returns the order. Internal: never in a customer response. |

A move the order machine does not allow (confirming a cancelled order, processing a `pending_confirmation` one, confirming an unpaid online order in `pending_payment`) is `409 INVALID_STATUS_TRANSITION` with `errors: { from, to }`. Every transition writes a history row with the staff id and an `order.status_changed` audit row; notes write `order.note_added`. There is no `/ready` endpoint: "Ready to Ship" is not an order status, it is derived from a shipment (APP_FLOW §7.5): booking a shipment (§5.19) shows it.

Roles (Permissions.php, unchanged): `orders.view` for admin, order-manager, accounts-manager, customer-support, delivery-manager; `orders.manage` and `orders.cancel` for admin and order-manager (and super-admin).

`GET /admin/orders` `data[]`:

```json
{
  "id": "01M8E0ZK5W2R8H3V1N6Q4T7YBD", "order_number": "ORD-KPXAE2NN",
  "status": "pending_confirmation", "display_status": "Pending Confirmation",
  "customer_name": "Tanvir Ahmed", "customer_phone": "8801822334455",
  "payment_method": "cod", "payment_status": "pending",
  "delivery_zone_code": "inside_dhaka", "channel": "web", "item_count": 2,
  "grand_total": {"amount": 106000, "currency": "BDT"}, "placed_at": "2026-11-27T08:10:00+00:00"
}
```

`GET /admin/orders/{id}` `data` is the customer `Order` above (same keys, except `note` is named `customer_note`) plus:

```json
{
  "customer_id": 12,
  "history": [
    { "machine": "order", "from_status": null, "to_status": "pending_confirmation", "actor_type": "customer", "actor_id": 12, "actor_name": null, "note": "Order placed", "created_at": "2026-11-27T08:10:00+00:00" },
    { "machine": "payment", "from_status": null, "to_status": "pending", "actor_type": "customer", "actor_id": 12, "actor_name": null, "note": null, "created_at": "2026-11-27T08:10:00+00:00" },
    { "machine": "order", "from_status": "pending_confirmation", "to_status": "confirmed", "actor_type": "staff", "actor_id": 3, "actor_name": "Rafi Hasan", "note": "Phone verified", "created_at": "2026-11-27T09:00:00+00:00" }
  ],
  "notes": [{ "id": 1, "body": "Customer asked for a morning delivery.", "staff_id": 3, "staff_name": "Rafi Hasan", "created_at": "2026-11-27T09:05:00+00:00" }]
}
```

`customer_id` is `null` for a guest order. `actor_type` is `customer` (`actor_id` null = guest), `staff` or `system` (the reservation sweep).

**Behind the scenes.** After a customer verifies an OTP (every sign-in), orders with the same phone and no customer are linked to the account (ORD-09), so a guest's earlier orders appear in `GET /orders`. And every minute `inventory:expire-reservations` (INV-04) expires reservations past their `expires_at` and cancels their unpaid (`pending_payment`) order with the reason "Payment was not completed in time." (actor `system`); COD reservations have no expiry, so none exist yet in production.

**Place-order retries.** `POST /checkout/place-order` stores a hash of the `Idempotency-Key` (scoped to the caller like the middleware's own record) on the order. If something fails after the order committed and the client retries with the same key, the first order is returned with `201` instead of a second one being placed (it does not matter that the response was a `5xx`, nor that the cart was refilled meanwhile).

### 5.18 Admin: notification templates and delivery log

Notifications (NTF-01, NTF-03). SMS only for now, sent through `SmsGateway` (the `log` driver by default). Permissions: `notifications.view` (reads), `notifications.manage` (edit). Roles `admin` and `super-admin` hold both.

| Method | Path | Permission | Notes |
|---|---|---|---|
| GET | `/admin/notification-templates` | `notifications.view` | All templates, ordered by event. |
| PATCH | `/admin/notification-templates/{id}` | `notifications.manage` | Any of `body_en`, `body_bn` (1-320 chars), `is_active`. A placeholder not allowed for the event is `422`. Audited as `notification_template.updated`. |
| POST | `/admin/notification-logs/{id}/resend` | `notifications.manage` | Re-queues a `failed` row (`409 NOTIFICATION_NOT_RESENDABLE` otherwise). Audited as `notification.resent`. |
| GET | `/admin/notification-logs` | `notifications.view` | Newest first. Filters: `status` (`queued`, `sent`, `failed`), `event`, `channel`, `recipient` (phone prefix), `per_page`. Paginated envelope. |

Events (`event`): `order.placed`, `order.confirmed`, `order.cancelled` and `shipment.dispatched`, `shipment.out_for_delivery`, `shipment.delivered`, `shipment.returned` (all live; shipment events dedupe per shipment and event). Placeholders: orders `{store} {store_phone} {name} {order_number} {total}`; shipments add `{courier} {tracking_number} {tracking_url}`. `{total}` renders as `Tk1,450` (the taka sign is not a GSM character).

```json
GET /api/v1/admin/notification-templates
{ "success": true, "message": "OK", "data": [
  { "id": 2, "event": "order.confirmed", "channel": "sms",
    "body_en": "{store}: Your order {order_number} is confirmed and we are preparing it. Thank you!",
    "body_bn": "{store}: আপনার অর্ডার {order_number} নিশ্চিত হয়েছে, আমরা প্রস্তুত করছি। ধন্যবাদ!",
    "is_active": true, "placeholders": ["store", "store_phone", "name", "order_number", "total"],
    "updated_at": "2026-11-28T09:00:00.000000Z" }
] }

GET /api/v1/admin/notification-logs?status=failed
{ "success": true, "message": "OK", "data": [
  { "id": 41, "channel": "sms", "event": "order.placed", "recipient": "8801711223344", "locale": "bn",
    "body": "Shobuj Shop: আপনার অর্ডার ORD-… পেয়েছি (মোট Tk1,450)। শীঘ্রই নিশ্চিত করব। ধন্যবাদ!",
    "status": "failed", "driver": "onecodesoft", "provider_message_id": null, "cost": null, "error": "provider down",
    "sent_at": null, "created_at": "2026-11-28T09:01:12.000000Z" }
], "meta": { "current_page": 1, "per_page": 20, "total": 1, "last_page": 1 } }
```

### 5.18a Admin: SMS provider settings (NTF-02, NTF-05 reduced)

The admin chooses the SMS driver and credentials; env (`SMS_*`, `backend/.env.example`) is only the default until the first save. Permission `sms.configure` (roles `admin`, `super-admin`) for all three. The token is encrypted at rest and never returned: only `has_token`. Drivers: `log` (default, writes to the log), `null`, `onecodesoft`, `ssl_wireless`.

| Method | Path | Notes |
|---|---|---|
| GET | `/admin/sms-settings` | The current configuration. |
| PUT | `/admin/sms-settings` | Any of `driver`, `base_url` (https only; required for `onecodesoft`), `sender_id` (max 30), `sid` (SSL Wireless sender id), `api_token` (blank keeps the stored one), `clear_token` (bool, removes it), `sending_enabled` (master switch: off blocks every message, OTP included), `daily_limit` (int, 0 = unlimited; at the limit non-OTP messages fail with "Daily SMS limit of N reached" while OTP still sends). Audited as `sms_settings.updated` with `token_changed` only. |
| POST | `/admin/sms-settings/test` | Body `{ phone, message? }`. Sends synchronously through the saved driver (ignores the switch and limit), throttled 10 per minute, audited. Always `200` with the outcome; `422` for a bad phone. |

```json
GET /api/v1/admin/sms-settings
{ "success": true, "message": "OK", "data": {
  "driver": "onecodesoft", "drivers": ["log", "null", "onecodesoft", "ssl_wireless"],
  "base_url": "https://bulk.example.com", "sender_id": "SHOP", "sid": "", "has_token": true,
  "sending_enabled": true, "daily_limit": 500, "sent_today": 42 } }

POST /api/v1/admin/sms-settings/test   { "phone": "01711223344" }
{ "success": true, "message": "OK", "data": { "status": "sent", "provider_ref": "m-123", "error": null } }
```

Delivery rules: only timeouts and 5xx are retried (3 tries, 30 s then 120 s); a provider rejection is final so a message is never charged twice. The driver, provider reference and error are stored on the `notification_logs` row. `sent_today` counts messages the app sent today (cache counter).

### 5.18b Customer notification inbox (NTF-04)

In-app copy of every order and shipment message for a signed-in customer's own orders (never guest orders). All routes `auth:customer`. Ids are ULIDs (`public_id`). Rows older than 90 days are deleted daily (`notifications:prune-inbox`).

| Method | Path | Notes |
|---|---|---|
| GET | `/notifications` | Newest first. `unread=1`, `per_page` (max 50). Paginated envelope; `meta.unread_count` is the customer's total unread. |
| POST | `/notifications/{id}/read` | Returns the row; `404` for another customer's id. |
| POST | `/notifications/read-all` | `{ "data": { "updated": 3 } }`. |

```json
{ "id": "01JD...", "type": "order.placed", "title_en": "Order received", "title_bn": "অর্ডার পেয়েছি",
  "body_en": "Shobuj Shop: We received your order ORD-... (total Tk1,450). ...", "body_bn": "...",
  "order_public_id": "01JC...", "read_at": null, "created_at": "2026-11-29T09:01:12.000000Z" }
```

### 5.18c Public store settings

`GET /settings/public`, no auth, cached (forgotten whenever a setting changes). An allow-list: nothing else is exposed. Money is `{ amount, currency }`.

```json
{ "success": true, "message": "OK", "data": {
  "store_name": "Shobuj Shop", "store_name_bn": "সবুজ শপ", "store_phone": "", "store_email": "",
  "store_address": "", "store_address_bn": "", "whatsapp_number": "",
  "facebook_url": "", "instagram_url": "", "youtube_url": "", "tiktok_url": "",
  "topbar_message_en": "", "topbar_message_bn": "", "store_logo_url": "",
  "free_delivery_threshold": { "amount": 200000, "currency": "BDT" }, "cod_limit": { "amount": 1500000, "currency": "BDT" },
  "return_window_days": 7, "vat_rate_bp": 0, "vat_inclusive": true, "vat_bin": "" } }
```

The new keys are editable in `PUT /admin/settings` (group `store`; URLs must be valid links).

### 5.19 Admin: shipments (manual courier booking)

Launch path (SHP-11): staff book the parcel in the courier's own panel, record it here, then move it by hand. The `manual` courier driver calls nothing; API couriers (SHP-04 onward) will use the same tables, machine and events. A shipment is addressed by its `id`, a ULID. One live shipment per order at launch (the schema allows more).

| Method | Path | Permission | Body | Notes |
|---|---|---|---|---|
| POST ⟳ | `/admin/orders/{id}/shipments` | `shipments.manage` | `{ courier?, courier_name, consignment_id, tracking_url?, cod_amount?, weight_grams?, note? }` | `201`. `Idempotency-Key` required. `courier` defaults to `manual` (the only one today). `courier_name` (2 to 100) is the real courier, e.g. "Steadfast"; `consignment_id` (1 to 100) unique per courier name; `tracking_url` http(s), max 500; `cod_amount` `{ amount, currency: "BDT" }`, defaults to what is still due (the payment amount while the payment is unpaid, 0 once paid), never more; `weight_grams` 1 to 100000; `note` internal, max 500. Order must be `confirmed` or `processing`; a `confirmed` order moves to `processing` in the same transaction. |
| GET | `/admin/shipments/{id}` | `shipments.view` | | The shipment with its order. |
| POST | `/admin/shipments/{id}/pickup-requested` | `shipments.manage` | `{ note? }` | `pending -> pickup_requested`. |
| POST | `/admin/shipments/{id}/picked-up` | `shipments.manage` | `{ note? }` | Handed to the courier. **Stock is deducted** (the order's reservation is committed). `ShipmentDispatched`. |
| POST | `/admin/shipments/{id}/in-transit` | `shipments.manage` | `{ note? }` | |
| POST | `/admin/shipments/{id}/out-for-delivery` | `shipments.manage` | `{ note? }` | Also the reattempt after `delivery_failed`. `ShipmentOutForDelivery`. |
| POST | `/admin/shipments/{id}/delivered` | `shipments.manage` | `{ note? }` | `ShipmentDelivered`: a pending COD payment becomes `paid`; the order becomes `completed` when every live shipment is delivered or returned. |
| POST | `/admin/shipments/{id}/delivery-failed` | `shipments.manage` | `{ note? }` | |
| POST | `/admin/shipments/{id}/returned` | `shipments.manage` | `{ note? }` | Returned to merchant. **Every item is restocked** (`return` movements, once). `ShipmentReturned`: a pending COD payment becomes `cancelled`; the order becomes `completed` when every live shipment is settled. |
| POST | `/admin/shipments/{id}/cancel` | `shipments.manage` | `{ note? }` | Before pickup only (`pending`, `pickup_requested`). The order and its stock reservation are untouched (book another, or cancel the order). |

Every move answers `200` with the shipment (`message` "Shipment updated"). Repeating a move the shipment has already made answers `200` with `message` "Shipment already in that status" and changes nothing (no second stock movement, history row, audit row or event), so the transition endpoints need no `Idempotency-Key`. A move the map does not allow is `409 INVALID_STATUS_TRANSITION`. The allowed moves (APP_FLOW §7.3): `pending -> pickup_requested | picked_up | cancelled`; `pickup_requested -> picked_up | cancelled`; `picked_up -> in_transit | out_for_delivery | delivered | delivery_failed | returned_to_merchant`; `in_transit -> out_for_delivery | delivered | delivery_failed | returned_to_merchant`; `out_for_delivery -> delivered | delivery_failed`; `delivery_failed -> out_for_delivery | returned_to_merchant`. Each move writes a tracking event (with the note), a `shipment` row in the order's history (with the staff actor and no note, because the customer timeline is built from it) and a `shipment.status_changed` audit row; booking writes `shipment.created`. The COD and completion effects run in queued listeners after commit (immediately in tests), so for a moment after `delivered` the order may still read `processing` / `pending`.

Roles (Permissions.php, unchanged): `shipments.view` for admin, order-manager, delivery-manager; `shipments.manage` for admin and delivery-manager (and super-admin).

Book:

```json
POST /admin/orders/01M8E3X3ZZNT519MEPJFQYCES1/shipments   Idempotency-Key: 3b7e...
{ "courier_name": "Steadfast", "consignment_id": "SF-48213977", "tracking_url": "https://steadfast.com.bd/t/SF-48213977",
  "weight_grams": 800, "note": "Fragile" }

201
{ "success": true, "message": "Shipment created", "data": {
  "id": "01M8E3X43ZEASBQH5DSFWQ6AWF",
  "order": { "id": "01M8E3X3ZZNT519MEPJFQYCES1", "order_number": "ORD-V2CCYPRG", "status": "processing" },
  "courier": "manual", "courier_name": "Steadfast", "consignment_id": "SF-48213977",
  "tracking_url": "https://steadfast.com.bd/t/SF-48213977", "status": "pending",
  "cod_amount": {"amount": 106000, "currency": "BDT"}, "weight_grams": 800, "note": "Fragile",
  "items": [{ "order_item_id": 1, "quantity": 1 }],
  "events": [{ "status": "pending", "message": "Fragile", "courier_status_raw": null, "occurred_at": "2026-11-27T09:03:11+00:00" }],
  "booked_at": "2026-11-27T09:03:11+00:00", "picked_up_at": null, "delivered_at": null, "returned_at": null, "cancelled_at": null
} }
```

`POST /admin/shipments/01M8E3X43ZEASBQH5DSFWQ6AWF/picked-up` `{ "note": "Rider took it" }` answers the same shape with `"status": "picked_up"`, `"picked_up_at": "2026-11-27T09:03:12+00:00"` and a second event `{ "status": "picked_up", "message": "Rider took it", ... }`. An illegal move:

```json
POST /admin/shipments/01M8E3X43ZEASBQH5DSFWQ6AWF/cancel
409 { "success": false, "message": "A shipment cannot move from picked_up to cancelled.", "code": "INVALID_STATUS_TRANSITION",
      "errors": { "from": "picked_up", "to": "cancelled" } }
```

**On the order.** `GET /orders/{id}`, `POST /orders/track` (customer, guest) carry `shipments[]` without staff data: no `note`, no event `message`, no courier code, no items, no actors:

```json
"shipments": [{
  "id": "01M8E3X43ZEASBQH5DSFWQ6AWF", "courier_name": "Steadfast", "consignment_id": "SF-48213977",
  "tracking_url": "https://steadfast.com.bd/t/SF-48213977", "status": "picked_up",
  "cod_amount": {"amount": 106000, "currency": "BDT"},
  "events": [{ "status": "pending", "occurred_at": "2026-11-27T09:03:11+00:00" }, { "status": "picked_up", "occurred_at": "2026-11-27T09:03:12+00:00" }],
  "booked_at": "2026-11-27T09:03:11+00:00", "picked_up_at": "2026-11-27T09:03:12+00:00",
  "delivered_at": null, "returned_at": null, "cancelled_at": null
}]
```

`GET /admin/orders/{id}` `shipments[]` adds `courier` (`manual`), `weight_grams`, `note`, `items` and the events' `message` and `courier_status_raw`. `display_status` and `timeline` follow the shipment (APP_FLOW §7.5): `Ready to Ship` once booked, `Shipped` at `picked_up` / `in_transit` / `delivery_failed`, `Out for Delivery`, `Delivered`, and `Returned` for a parcel returned to the merchant; a cancelled shipment falls back to the order status (`Processing`). The `Ready to Ship` timeline entry's note is "Booked with Steadfast, consignment SF-48213977".

**Events** (after commit; public properties): `ShipmentStatusChanged` (every change, booking included), `ShipmentDispatched` (`picked_up`), `ShipmentOutForDelivery`, `ShipmentDelivered`, `ShipmentReturned`. Each carries `orderId`, `orderPublicId`, `orderNumber`, `shipmentId`, `shipmentPublicId`, `courierCode`, `courier` (display name), `trackingNumber` (the consignment id), `trackingUrl`, `fromStatus` (null at booking), `status`, `codAmount` (poisha), `actorType`, `actorId`.

### 5.20 Coupons (admin CRUD, public list, redemption)

PRM-01 to PRM-03. Money in and out is integer poisha (`value`, `max_discount_amount`, `min_order_amount` are sent as integers and returned as Money objects). Times are ISO 8601. Codes are stored upper case (`eid10` is `EID10`); `A-Z 0-9 _ -`, 3 to 40.

**Types.** `fixed`: `value` off the eligible lines (at most their subtotal). `percentage`: `value_bps` (1000 = 10%, 1 to 10000) of the eligible lines, rounded half up to the poisha, at most `max_discount_amount` when set. `free_delivery`: no item discount, the delivery charge is waived. Eligible lines: all of them, or with `product_ids` / `category_ids` only lines whose product is listed or is in one of the categories or their descendants. `min_order_amount` is compared with the whole cart subtotal before discount. `usage_limit` (null = unlimited) counts every order; `usage_limit_per_customer` counts by the order phone (and the account), so a guest cannot get round it with a new cart. `first_order_only`: the person has no order that is not cancelled. A cancelled order gives its use back (once).

**Admin** (`auth:staff`):

| Method | Path | Permission | Notes |
|---|---|---|---|
| GET | `/admin/coupons` | `coupons.view` | Paginated (`per_page` 1 to 100, default 20), newest first. Filters: `q` (code or name, contains), `type`, `status` (`active`, `inactive`, `scheduled`, `expired`, `exhausted`), `is_public`. |
| POST | `/admin/coupons` | `coupons.manage` | `201`. Audited `coupon.created`. |
| GET | `/admin/coupons/{id}` | `coupons.view` | |
| PATCH | `/admin/coupons/{id}` | `coupons.manage` | Any subset of the create fields. `product_ids` / `category_ids` replace that scope when sent. Changing `type` clears the fields the new type does not use. `usage_limit` cannot go below `used_count`. `409 COUPON_IN_USE` to change the code of a coupon used on an order. Orders already placed keep what they froze. Audited `coupon.updated` (before and after). |
| POST | `/admin/coupons/{id}/activate`, `/deactivate` | `coupons.manage` | Idempotent; audited only when the state changes. |
| DELETE | `/admin/coupons/{id}` | `coupons.manage` | Only a coupon never used (no redemption, even a released one): otherwise `409 COUPON_IN_USE`, deactivate it instead. A real delete, so the code can be reused. Audited. |

Create body (`POST /admin/coupons`):

```json
{
  "code": "eid10", "name_en": "10% off up to ৳500", "name_bn": "১০% ছাড়",
  "description_en": "On orders above ৳3,000", "description_bn": "৩,০০০ টাকার অধিক অর্ডারে",
  "type": "percentage", "value_bps": 1000, "max_discount_amount": 50000, "min_order_amount": 300000,
  "usage_limit": 100, "usage_limit_per_customer": 1, "first_order_only": false, "is_public": true, "is_active": true,
  "starts_at": "2026-11-01T00:00:00+06:00", "ends_at": "2026-12-31T23:59:59+06:00",
  "product_ids": [], "category_ids": [14]
}
```

Required: `code`, `name_en`, `name_bn`, `type`, and `value` (fixed) or `value_bps` (percentage). `value` only on `fixed`; `value_bps` and `max_discount_amount` only on `percentage` (`422 VALIDATION_FAILED` otherwise). `ends_at` after `starts_at`. Unknown product or category ids are `errors.product_ids` / `errors.category_ids`. Defaults: `min_order_amount` 0, limits null, flags false except `is_active` true.

Response `201` (`data`), the same shape for every admin endpoint:

```json
{
  "id": 7, "code": "EID10", "name_en": "10% off up to ৳500", "name_bn": "১০% ছাড়",
  "description_en": "On orders above ৳3,000", "description_bn": "৩,০০০ টাকার অধিক অর্ডারে",
  "type": "percentage", "value": null, "value_bps": 1000,
  "max_discount_amount": {"amount": 50000, "currency": "BDT"}, "min_order_amount": {"amount": 300000, "currency": "BDT"},
  "usage_limit": 100, "usage_limit_per_customer": 1, "used_count": 0,
  "first_order_only": false, "is_public": true, "is_active": true, "status": "active",
  "starts_at": "2026-10-31T18:00:00+00:00", "ends_at": "2026-12-31T17:59:59+00:00",
  "product_ids": [], "category_ids": [14],
  "created_at": "2026-11-27T09:30:00+00:00", "updated_at": "2026-11-27T09:30:00+00:00"
}
```

`status` is derived: `inactive` (switched off), `expired` (`ends_at` passed), `exhausted` (`used_count >= usage_limit`), `scheduled` (`starts_at` ahead), else `active`. Errors: `VALIDATION_FAILED`, `COUPON_IN_USE` (409), `NOT_FOUND`, `FORBIDDEN`, `UNAUTHENTICATED`.

**Public**: `GET /coupons` (no auth). The storefront offers page: coupons with `is_public`, switched on, inside their window and with uses left, ending soonest first (open-ended last), at most 50. No limits, counts or scope ids. Response `200` (`data`):

```json
[{
  "code": "EID10", "name_en": "10% off up to ৳500", "name_bn": "১০% ছাড়",
  "description_en": "On orders above ৳3,000", "description_bn": "৩,০০০ টাকার অধিক অর্ডারে",
  "type": "percentage", "value": null, "value_bps": 1000,
  "max_discount_amount": {"amount": 50000, "currency": "BDT"}, "min_order_amount": {"amount": 300000, "currency": "BDT"},
  "first_order_only": false, "restricted": true,
  "starts_at": "2026-10-31T18:00:00+00:00", "ends_at": "2026-12-31T17:59:59+00:00"
}]
```

`restricted` is true when the coupon applies only to some products or categories. Applying it is `POST /cart/coupon` (§5.14).

**Redemption** (no endpoint of its own). Inside the place-order transaction, after the order row: `UPDATE coupons SET used_count = used_count + 1 WHERE code = ? AND is_active AND in window AND (usage_limit IS NULL OR used_count < usage_limit)`; no row means the use is gone (`COUPON_USAGE_LIMIT`, or why it stopped applying). The row stays locked to the commit, so orders on one coupon run one after the other; then the person's unreleased redemptions are counted with a locking read against `usage_limit_per_customer` (`COUPON_CUSTOMER_LIMIT`), and a `coupon_redemptions` row is written (order id, customer id, phone, item discount, waived delivery fee). Any failure rolls back the whole order. A cancellation (customer, guest, admin or the unpaid-order sweep) gives the use back inside the cancellation transaction, exactly once: it claims the redemption with `released_at IS NULL` and only then decrements `used_count`.

### 5.21 Admin: staff and roles

FND-05. Staff are addressed by their numeric `id`. The password hash never leaves the API. The permission is checked in the FormRequest (list, create, update, roles) or by `can:` (show, activate, deactivate). `403 FORBIDDEN` without it. Every write is audited.

| Method | Path | Permission | Notes |
|---|---|---|---|
| GET | `/admin/staff` | `staff.view` | Paginated, by name. Filters: `q` (name or email contains), `role` (exact role name), `is_active`. |
| GET | `/admin/staff/{id}` | `staff.view` | |
| POST | `/admin/staff` | `staff.manage` | `201`. `{ name, email (unique), phone?, password (min 10), roles?: [role names] }`. Giving `roles` also needs `roles.manage`; giving `super-admin` needs a super admin. Audited `staff.created` (the audit row has no password). |
| PATCH | `/admin/staff/{id}` | `staff.manage` | Any of `name`, `email`, `phone`, `password`. A new password revokes the member's tokens (signed out everywhere). Audited `staff.updated` (`password_changed: true`, never the value). Roles and status are not changed here. |
| PUT | `/admin/staff/{id}/roles` | `roles.manage` | `{ roles: [role names] }` replaces the member's roles (`[]` removes all). The member's tokens stay valid; permissions follow the roles at once. Audited `staff.roles_changed` with `{ roles }` before and after; sending the same roles writes nothing. |
| POST | `/admin/staff/{id}/deactivate`, `/activate` | `staff.manage` | Deactivating revokes every token and blocks login (`INVALID_CREDENTIALS`). Idempotent; audited `staff.deactivated` / `staff.activated` only when the state changes. |
| GET | `/admin/roles` | `staff.view` | `[{ name, permissions: [..] }]` for the role picker. Extended in §5.43 (`id`, `is_built_in`, `staff_count`) with role create, update and delete. `super-admin` lists every permission. |

Rules (all in one transaction, super admins locked): nobody changes their own roles or deactivates themselves (`409 CANNOT_CHANGE_OWN_ACCESS`); only a super admin grants or removes `super-admin` (`403 FORBIDDEN`); the last active super admin cannot be deactivated or lose the role (`409 LAST_SUPER_ADMIN`). Only `super-admin` holds `staff.manage` and `roles.manage` by default; `admin` can read staff.

```json
{
  "id": 7, "name": "Rafi Hasan", "email": "rafi@example.test", "phone": "01711223344",
  "is_active": true, "roles": ["order-manager"],
  "last_login_at": "2026-11-27T09:12:44+00:00", "created_at": "2026-11-27T08:00:00+00:00"
}
```

---

### 5.22 Admin: customers

FND-12. Customers are addressed by their `id` (ULID). Requires a staff token; a customer token is `401`.

| Method | Path | Permission | Notes |
|---|---|---|---|
| GET | `/admin/customers` | `customers.view` | Paginated, newest first. Filters: `q` (name or email contains; a phone in any spelling, or at least 4 digits of one), `status` (`active`, `blocked`; other values `422`). |
| GET | `/admin/customers/{id}` | `customers.view` | The customer, `stats` and the 10 newest orders. |
| GET | `/admin/customers/{id}/orders` | `customers.view` | The full order history, paginated, newest first. |
| POST | `/admin/customers/{id}/block`, `/unblock` | `customers.manage` | `{ reason? }` (max 500). Blocking revokes every customer token and the next OTP sign-in answers `403 ACCOUNT_UNAVAILABLE`; the customer's orders are untouched. Idempotent; audited `customer.blocked` / `customer.unblocked` with the reason only when the state changes. Returns the customer. |

`GET /admin/customers/{id}` `data`:

```json
{
  "id": "01M8E0ZK5W2R8H3V1N6Q4T7YBD", "name": "Farhana Akter", "phone": "01711223344", "email": null,
  "locale": "bn", "status": "active", "phone_verified": true,
  "last_login_at": "2026-11-27T09:12:44+00:00", "created_at": "2026-11-20T14:02:10+00:00",
  "stats": {
    "orders": 2, "cancelled_orders": 1,
    "total_spent": { "amount": 106000, "currency": "BDT" },
    "last_order_at": "2026-11-27T08:10:00+00:00"
  },
  "recent_orders": [
    { "id": "01M8E1B4Q0X5M2D9R7S3K6N8WF", "order_number": "ORD-KPXAE2NN", "status": "cancelled", "payment_method": "cod",
      "grand_total": { "amount": 206000, "currency": "BDT" }, "placed_at": "2026-11-27T08:20:00+00:00" }
  ]
}
```

`total_spent` is the grand total of the customer's orders that are not cancelled. Orders placed as a guest and linked at sign-in (ORD-09) are included.

---

### 5.23 Home page, banners, home sections and pages (CMS)

CMS-01 and CMS-02. Everything under `/admin` needs `cms.manage` (admin and super-admin): `403 FORBIDDEN` otherwise, `422 VALIDATION_FAILED` with `errors.<field>` for bad input. Writes are audited (`banner.*`, `home_section.*`, `page.*`).

**Public**

| Method | Path | Notes |
|---|---|---|
| GET | `/home` | One response for the whole home page, cached for up to 5 minutes (shorter when a banner or section starts or ends sooner) and dropped at once when staff change a banner or section. Product changes show within the TTL. |
| GET | `/pages` | The published pages, titles only: `[{ slug, title_en, title_bn }]` (footer links). |
| GET | `/pages/{slug}` | A published page; `404 NOT_FOUND` for an unknown or unpublished slug. |

`GET /home` `data`. `banners` always has the three placements (possibly empty lists); only live banners (active and inside their schedule) appear, by `sort_order`. `sections` are the live sections in order; one with nothing to show is left out. A product section carries `products` (the same cards as `GET /products`); a `category_grid` carries `categories`. `featured_categories` are the active top-level categories (at most 8).

```json
{
  "banners": {
    "hero": [{ "id": 3, "title_en": "Eid sale", "title_bn": "ঈদ সেল", "subtitle_en": "Up to 40% off", "subtitle_bn": "৪০% পর্যন্ত ছাড়",
               "cta_label_en": "Shop now", "cta_label_bn": "কিনুন",
               "image_desktop_url": "https://cdn.example/banner/2026/11/01jd...jpg", "image_mobile_url": null, "link_url": "/products" }],
    "promo": [], "strip": []
  },
  "sections": [
    { "id": 1, "type": "featured", "title_en": "Featured", "title_bn": "বাছাই করা",
      "products": [{ "id": 12, "slug": "samsung-galaxy-s24", "name_en": "Samsung Galaxy S24", "name_bn": "স্যামসাং গ্যালাক্সি এস২৪",
                     "brand": { "slug": "samsung", "name_en": "Samsung", "name_bn": "স্যামসাং" }, "category": { "slug": "phones", "name_en": "Phones", "name_bn": "ফোন" },
                     "image": "https://cdn.example/product/...jpg", "thumbnail_url": "https://cdn.example/product/..._thumb.jpg",
                     "regular_price": { "amount": 8500000, "currency": "BDT" }, "in_stock": true }] },
    { "id": 2, "type": "category_grid", "title_en": "Shop by category", "title_bn": "ক্যাটাগরি অনুযায়ী কিনুন",
      "categories": [{ "id": 4, "slug": "phones", "name_en": "Phones", "name_bn": "ফোন", "image_url": null }] }
  ],
  "featured_categories": [{ "id": 4, "slug": "phones", "name_en": "Phones", "name_bn": "ফোন", "image_url": null }]
}
```

(The product card is abbreviated here: it is exactly the card of §5.12.)

`GET /pages/{slug}` `data`: `{ slug, title_en, title_bn, body_en, body_bn, meta_title, meta_description, updated_at }`. Bodies are sanitised HTML. Seven placeholder pages are seeded and published: `about`, `contact`, `privacy`, `terms`, `return-policy`, `delivery-policy`, `faq`.

**Admin: banners** (`placement`: `hero`, `promo`, `strip`)

| Method | Path | Notes |
|---|---|---|
| GET | `/admin/banners` | Paginated. Filters: `placement`, `q` (title contains), `state` (`live`, `scheduled`, `expired`, `inactive`). Ordered by placement, `sort_order`, id. |
| POST | `/admin/banners` | `201`. |
| GET, PATCH, DELETE | `/admin/banners/{id}` | PATCH takes any subset. DELETE removes the row and its image files. |

Body: `placement`, `title_en`, `title_bn` (max 200), `subtitle_en/bn` (300), `cta_label_en/bn` (80), `image_desktop_path` (required) and `image_mobile_path`: the `path` returned by `POST /admin/uploads` with `purpose: banner` (any other path is `422`), `link_url` (a site path starting with a single `/`, or an `https://` URL; `javascript:`, `//host`, `http://` are `422`), `sort_order`, `starts_at`, `ends_at` (must be after `starts_at`; both optional: open ended), `is_active` (default true). Response adds `image_desktop_url`, `image_mobile_url`, `state`. Replacing an image deletes the old file.

**Admin: home sections**

| Method | Path | Notes |
|---|---|---|
| GET | `/admin/home-sections` | Paginated, by `sort_order`. Filters: `type`, `state`. |
| POST | `/admin/home-sections` | `201`. |
| GET, PATCH, DELETE | `/admin/home-sections/{id}` | Changing `type` or `config` rebuilds the config; keys the type does not use are dropped. |

Body: `type`, `title_en`, `title_bn`, `config`, `sort_order`, `starts_at`, `ends_at`, `is_active`. `type` and `config`:

| `type` | `config` | Shows |
|---|---|---|
| `featured` | `{ limit?: 1-24 }` (default 8) | Products flagged featured, most sold first |
| `new_arrivals` | `{ limit? }` | Newest published products |
| `best_selling` | `{ limit? }` | Most sold products |
| `category_products` | `{ category_id, limit? }` | Products in the category and its subcategories |
| `manual_products` | `{ product_ids: [1-24 ids] }` | Those products, in that order |
| `category_grid` | `{ category_ids: [1-12 ids] }` | Category tiles, in that order |

An unknown product or category id is `422` on `config.product_ids` / `config.category_id` / `config.category_ids`.

**Admin: pages**

| Method | Path | Notes |
|---|---|---|
| GET | `/admin/pages` | Paginated by id. Filters: `q` (slug or title contains), `is_published`. |
| POST | `/admin/pages` | `201`. `{ slug (letters, digits, - _, unique), title_en, title_bn, body_en, body_bn, meta_title?, meta_description?, is_published? (default false) }`. |
| GET, PATCH, DELETE | `/admin/pages/{id}` | PATCH takes any subset except `slug`, which is fixed once created (links point at it). |

Both bodies are sanitised on write (symfony/html-sanitizer): headings, paragraphs, lists, tables, links (`https`, `http`, `mailto`, `tel`, relative; `rel="noopener noreferrer"` added) and images (`https` or relative) stay; scripts, styles, forms, iframes, event handlers and `javascript:` or `data:` URLs are removed. The response and the public page return the cleaned HTML. The audit row of an update records `body_changed`, not the text.

---

### 5.24 Admin: dashboard

RPT-01. `GET /admin/dashboard`, `reports.view` (admin, accounts-manager, super-admin). Read from the other modules' statistics contracts, cached for 60 seconds (`generated_at` tells when it was computed). "Today" and "this month" start at midnight in `BUSINESS_TIMEZONE` (`Asia/Dhaka`). Sales are booked sales: orders that are not cancelled, by placed time, grand total.

```json
{
  "generated_at": "2026-11-27T10:21:05+00:00", "timezone": "Asia/Dhaka",
  "sales": {
    "today": { "amount": { "amount": 212000, "currency": "BDT" }, "orders": 2 },
    "month": { "amount": { "amount": 5300000, "currency": "BDT" }, "orders": 41 },
    "total": { "amount": { "amount": 9120000, "currency": "BDT" }, "orders": 77 }
  },
  "orders": { "total": 80, "pending": 6, "pending_payment": 0, "pending_confirmation": 6, "confirmed": 3, "processing": 11,
              "completed": 52, "delivered": 49, "cancelled": 8, "needs_review": 2 },
  "customers": { "total": 120, "new_this_month": 18 },
  "products": { "total": 64, "active": 58 },
  "inventory": { "low_stock_variants": 5, "out_of_stock_variants": 3 },
  "payments": {
    "by_method": [{ "method": "cod", "count": 80, "paid": { "amount": 7500000, "currency": "BDT" } }],
    "by_status": [{ "status": "paid", "count": 49, "amount": { "amount": 7500000, "currency": "BDT" } },
                  { "status": "pending", "count": 23, "amount": { "amount": 1500000, "currency": "BDT" } }]
  },
  "cod": { "collected": { "amount": 7500000, "currency": "BDT" }, "outstanding": { "amount": 1500000, "currency": "BDT" } },
  "delivery": { "window_days": 30, "delivered": 40, "returned": 4, "in_flight": 9, "success_bp": 9090, "average_hours": 52 }
}
```

Definitions: `orders.pending` = `pending_payment` + `pending_confirmation`; `orders.delivered` = orders with a delivered shipment (all time), `completed` = status `completed` (also reached by a returned parcel); `needs_review` = COD orders flagged by ORD-07, not cleared, not cancelled or completed. `inventory` counts live variants: low stock = a threshold is set and available (on hand minus reserved) is at or below it; out of stock = available 0 (a variant can be in both). Payments `paid` and `cod.collected` count payments that are `paid`, `partially_refunded` or `refunded` (before refunds); `cod.outstanding` is COD still `pending`. `delivery` covers the last 30 days: `success_bp` = delivered / (delivered + returned) in basis points (`null` with none), `average_hours` = whole hours from booking to delivery (`null` with none), `in_flight` = picked up, in transit, out for delivery or delivery failed, right now.

---

### 5.24a Admin: reports and exports

RPT-02, RPT-03, RPT-04. All `GET`, all cached for 60 seconds per parameter set (plain arrays; money is `{ "amount": poisha, "currency": "BDT" }`, shares and changes are integer basis points, `null` when the base is 0).

**Filters.** `from`, `to` (`Y-m-d`, Asia/Dhaka days, both inclusive; default the last 30 days; `to` before `from` or more than 366 days answers `422`). Every report answers `period: { from, to, days, timezone }`. Revenue is the dashboard's rule: orders that are not cancelled, by placed time, grand total.

| Path | Permission | Extra filters |
|---|---|---|
| `GET /admin/dashboard` | `reports.view` | `from`, `to`: adds `period` and `comparison` (below) to the dashboard of 5.24 |
| `GET /admin/reports/sales` | `reports.view` | `group=day\|week\|month` (default `day`; weeks start Monday) |
| `GET /admin/reports/products` | `reports.view` | `group_by=product\|variant`, `category_id` (sub-categories included), `brand_id`, `sort=units\|revenue\|margin` (default `revenue`), `limit` 1 to 100 (default 10) |
| `GET /admin/reports/categories`, `/brands` | `reports.view` | none |
| `GET /admin/reports/customers` | `reports.view` | `limit` (top customers, default 10) |
| `GET /admin/reports/orders`, `/cod`, `/coupons` | `reports.view` | none |
| `GET /admin/reports/inventory` | `reports.view` | `slow_days` 1 to 365 (default 30), `limit` list length (default 50) |
| `GET /admin/exports/{type}` | `reports.export` | `type` = `sales`, `products`, `customers`, `orders`, `inventory`, `cod`, `coupons`; the filters of the matching report |

**Dashboard comparison** (added to the 5.24 body; the old fields are unchanged): `period`, and `comparison: { previous_period: {from,to,days,timezone}, revenue: {value: Money, previous: Money, change_bp}, orders: {value, previous, change_bp}, average_order_value: {value: Money, previous: Money, change_bp}, new_customers: {value, previous, change_bp} }` against the period of equal length right before. `new_customers` = registrations.

**Sales** `data`: `{ period, group, series: [ { date, orders, cancelled_orders, gross_sales, discounts, delivery_charges, tax, refunds, refund_count, net_sales, total_revenue, average_order_value } ], totals: { same keys } }`. One row per bucket, empty ones are zeros; `date` is the first day of the bucket. `gross_sales` = item subtotal, `net_sales` = gross - discounts - refunds, `total_revenue` = grand totals, `refunds` = completed refunds by completion day, `cancelled_orders` = cancelled orders by placed day (not in `orders`).

**Products** `data`: `{ period, group_by, sort, limit, items: [ { product_id, variant_id (null per product), sku, name_en, name_bn, variant_label_en, variant_label_bn, units, revenue, cost, gross_margin, margin_bp, units_without_cost } ], no_sales: [ { id, name_en, name_bn, category_id, brand_id } ] }`. From the order item snapshots: `revenue` = line total - item discount, `cost` = `purchase_cost` x units (items without a recorded cost add 0 and are counted in `units_without_cost`). `no_sales`: up to 50 active products published before the period ended that sold nothing in it.

**Categories / brands** `data`: `{ period, total_revenue, rows: [ { id (null = no brand), name_en, name_bn, products_sold, units, revenue, cost, gross_margin, share_bp } ] }` by the product's primary category or brand, biggest first.

**Customers** `data`: `{ period, orders, customers, new_customers, returning_customers, new_share_bp, orders_per_customer ("1.50"), guest_orders, guest_share_bp, registrations, top_customers: [ { phone, name, is_guest, orders, spend, average_order_value, last_order_at, is_new } ] }`. A customer is a phone number; new = first not-cancelled order ever is inside the period.

**Orders** `data`: `{ period, total, by_status: { status: count }, by_payment_method: [ {method, orders, revenue} ], by_zone: [ {code, orders, revenue} ], by_district: [ {district_id, name_en, name_bn, orders, revenue} ], cancellation_reasons: [ {reason, count} ] (cancelled in the period, top 20), timings: { confirmed|dispatched|delivered: { average_minutes, orders } } }`. Orders are those placed in the period (`by_status` counts every status; `revenue` skips cancelled). Timings run from placed time to confirmation, the first shipment pick-up and the first delivery.

**Inventory** `data`: `{ period, valuation: { units_on_hand, at_cost, at_selling_price, units_without_cost }, low_stock: { count, items: [ {variant_id, product_id, sku, name_en, name_bn, on_hand, reserved, available, low_stock_threshold} ] }, out_of_stock: {count, items}, slow_movers: { days, count, items: [ ... + last_sold_at, value_at_cost ] }, movements: [ { type, movements, units_in, units_out, reserved_change } ] }`. Live variants, summed over locations; low and out of stock use the dashboard's definitions; slow movers have stock and no sale for `slow_days` (most stock first); `movements` are ledger totals in the period.

**COD** `data`: `{ period, totals, by_courier: [ {courier, ...} ], by_zone: [ {zone, ...} ] }`, each with `shipments, delivered, returned, in_flight, cancelled, success_bp, return_bp, cod_collected, cod_settled, cod_outstanding, cod_returned, cod_at_risk`. Shipments booked in the period; `cod_collected` = COD amount of delivered parcels, `cod_settled` = of those in a settled COD settlement, `cod_outstanding` = collected - settled, rates over delivered + returned.

**Coupons** `data`: `{ period, totals: { redemptions, discount, delivery_discount }, coupons: [ { code, name_en, name_bn, type, redemptions, released, discount, delivery_discount } ] }` for redemptions made in the period; released ones (order cancelled) are counted apart and not in the sums.

**Exports.** `GET /admin/exports/{type}` streams `text/csv; charset=UTF-8` (a byte order mark first, so Excel shows Bangla), `Content-Disposition: attachment; filename="{type}-{from}-to-{to}.csv"`, chunked, at most 50,000 data rows, money as plain decimals (`1450.00`), text starting with `= + @` or a non-numeric `-` gets a leading `'`. Each export writes an audit row `report.exported`. `orders` has one row per order placed in the period (all statuses) with customer, phone, address, zone, totals, coupon, payment method and status, courier, consignment and shipment status. Unknown type: `404`; no `reports.export`: `403`. Validation errors answer the usual JSON envelope before any streaming starts.

Roles: `reports.view` and `reports.export` go to admin and accounts-manager (super-admin passes every check). Re-run `RolesAndPermissionsSeeder` on an existing database.

---

### 5.25 COD risk check and phone blocklist (ORD-07, reduced scope)

Only a value limit and a phone blocklist. No scoring from order history and no OTP confirmation yet (CONTEXT §6 #5 stays open).

- **Blocklist.** A phone on it cannot place a cash-on-delivery order: `POST /checkout/place-order` with `payment_method: cod` answers `403 PHONE_BLOCKED` when the customer's phone or the delivery contact's phone is listed (any spelling is matched, phones are stored as `8801XXXXXXXXX`). Online payment methods are not affected.
- **COD limit.** Unchanged: above `cod_limit` (default ৳15,000) COD is not offered (`COD_NOT_AVAILABLE`).
- **Review threshold.** New setting `cod_review_threshold` (default ৳10,000). When a COD order is placed, a queued listener on `OrderPlaced` records a risk decision once per order: `review` when its total is above the threshold (`cod_value_over_threshold`) or a phone is blocklisted by then (`phone_blocklisted`), otherwise `clear`. The order stays `pending_confirmation`; nothing is cancelled or blocked. Non-COD orders have no decision (`risk: null`).
- **Review.** A `review` order shows `needs_review: true` in `GET /admin/orders` (filter `needs_review=1`) and in the detail, until staff clear it with `POST /admin/orders/{id}/risk/clear`, or confirm the order (confirming is the review decision and clears it with the note "Cleared by confirming the order"). A cancelled or completed order no longer needs review. The dashboard counts the open ones (`orders.needs_review`). The decision is never in a customer response.

`risk` in `GET /admin/orders/{id}`:

```json
{
  "needs_review": true,
  "risk": {
    "decision": "review", "reasons": ["cod_value_over_threshold"],
    "order_total": { "amount": 1306000, "currency": "BDT" }, "review_threshold": { "amount": 1000000, "currency": "BDT" },
    "reviewed_at": null, "reviewed_by": null, "reviewed_by_name": null, "review_note": null
  }
}
```

**Blocklist (admin).** `orders.view` to read, `orders.manage` to change (admin, order-manager; customer-support can read).

| Method | Path | Notes |
|---|---|---|
| GET | `/admin/blocked-phones` | Paginated, newest first. `q`: reason contains, or at least 4 digits of the phone. |
| POST | `/admin/blocked-phones` | `201`. `{ phone, reason? (max 500) }`; the phone in any Bangladeshi spelling, `422` when invalid or already listed. Audited `blocked_phone.created`. |
| PATCH | `/admin/blocked-phones/{id}` | `{ reason }` (string or null) only. Audited `blocked_phone.updated`. |
| DELETE | `/admin/blocked-phones/{id}` | Audited `blocked_phone.deleted`. |

Row: `{ "id": 4, "phone": "01711223344", "reason": "Refused three parcels", "created_by": 3, "created_at": "2026-11-27T09:00:00+00:00" }`.

---

### 5.40 Saved addresses and sessions (FND-04, FND-07)

All `auth:customer`, always scoped to the signed-in customer (another customer's id is `404`).

| Method | Path | Notes |
|---|---|---|
| GET | `/addresses` | Default first, then newest. `data` is a list (at most 10). |
| POST | `/addresses` | Body below. `201`. The first address becomes the default; `is_default: true` makes this one the default and clears the other. Over 10: `422 ADDRESS_LIMIT_REACHED`. |
| PUT | `/addresses/{id}` | Same body (full replace). The default cannot be switched off here: make another address the default instead. |
| DELETE | `/addresses/{id}` | Deleting the default promotes the most recently saved remaining address. |
| POST | `/addresses/{id}/default` | Makes it the only default. |

```json
// body
{ "label": "home", "recipient_name": "Rahim Uddin", "phone": "01712345678",
  "division_id": 3, "district_id": 18, "upazila_id": 301,
  "address_line": "House 12, Road 7", "landmark": "Near the mosque", "is_default": false }
// data
{ "id": "01J...", "label": "home", "recipient_name": "Rahim Uddin", "phone": "01712345678",
  "division": { "id": 3, "name_en": "Dhaka", "name_bn": "ঢাকা" },
  "district": { "id": 18, "name_en": "Dhaka", "name_bn": "ঢাকা" },
  "upazila":  { "id": 301, "name_en": "Dhanmondi", "name_bn": "ধানমন্ডি" },
  "address_line": "House 12, Road 7", "landmark": "Near the mosque", "is_default": true,
  "serviceable": true, "delivery_zone": { "code": "inside_dhaka", "name_en": "Inside Dhaka", "name_bn": "ঢাকার ভিতরে" },
  "created_at": "2026-11-29T10:00:00+00:00" }
```

`label` is `home`, `office` or `other`. `upazila_id` is checked through Geo: unknown or switched off is `422 LOCATION_NOT_SERVICEABLE`; a `district_id` or `division_id` that is not the upazila's own is `422 VALIDATION_FAILED` on that field. If an area is switched off after the address was saved, the list still returns it with `serviceable: false`, `delivery_zone: null` and null names. Checkout is unchanged: it still takes an inline address (send the saved one's ids and text).

| Method | Path | Notes |
|---|---|---|
| GET | `/auth/sessions` | The customer's unexpired Sanctum tokens, most recently used first: `{ id, device, created_at, last_used_at, expires_at, current }`. `device` is the `device_name` given at sign-in (the user agent is not stored). |
| DELETE | `/auth/sessions/{id}` | Signs that session out (`id` is the numeric id above). Another customer's id is `404`. |
| POST | `/auth/sessions/revoke-others` | Signs out every session but the current one: `data: { "revoked": 2 }`. |

Account deletion (`DELETE /auth/account`) is **not built**.

### 5.41 Product reviews (ENG-01, ENG-02)

**Public:** `GET /products/{slug}/reviews?sort=newest|highest|lowest&rating=1..5&page=&per_page=` (default 20, max 50). Approved reviews of an active product only; unknown or inactive slug is `404`. Besides the usual pagination keys, `meta` carries the summary of **all** approved reviews (not just the filtered page):

```json
{ "meta": { "current_page": 1, "per_page": 20, "total": 2, "last_page": 1,
            "average": 3.5, "rating_count": 2, "breakdown": { "5": 1, "4": 0, "3": 0, "2": 1, "1": 0 } },
  "data": [ { "id": "01J...", "rating": 5, "title": "Great", "body": "Works well.", "reviewer": "Rahim U.",
              "verified_purchase": true,
              "images": [ { "url": "https://.../review/2026/11/x.jpg", "thumbnail_url": "https://.../x_thumb.jpg" } ],
              "reply": { "body_en": "Thank you!", "body_bn": "ধন্যবাদ!", "replied_at": "2026-11-29T10:00:00+00:00" },
              "created_at": "2026-11-29T09:00:00+00:00" } ] }
```

`reviewer` is the first name plus the first letter of the last name ("Rahim U."; one word stays as is; no name is "Customer"). `reply` is null without a seller reply. `products.rating_avg` / `rating_count` (and the `rating` object on product cards and detail) are recomputed from approved reviews, in the same transaction, on every change of an approved state.

**Customer** (`auth:customer`; another customer's review is `404`):

| Method | Path | Notes |
|---|---|---|
| GET | `/reviews/eligible` | Delivered order lines (order `completed`) not yet reviewed, newest order first: `{ order_item_id, order_number, product: { id, slug, name_en, name_bn }, variant_label_en, variant_label_bn, image_url, ordered_at }`. |
| GET | `/reviews` | The customer's own reviews, newest first, with `status`. |
| POST | `/order-items/{id}/review` | `{ rating 1..5, title? (150), body (3..2000), image_ids? (max 5 upload ids) }`. `{id}` is the `order_items.id` the order endpoints return in `items[].id`. `201`. Not delivered or not theirs: `422 REVIEW_NOT_ELIGIBLE`; second review of the line: `409 REVIEW_ALREADY_EXISTS`. |
| PUT | `/reviews/{id}` | Same body. Leaving `image_ids` out keeps the photos; sending it replaces them. |
| DELETE | `/reviews/{id}` | Removes the review and its photos. The line can be reviewed again. |

Images are `POST /uploads` ids with `purpose = review`; they must be the customer's own and not yet used (`422` on `images` otherwise). The review resource (`MyReview`) is the public shape plus `status` (`pending`, `approved`, `rejected`, `hidden`), `order_item_id`, `product: { id, slug, name_en, name_bn }`, `updated_at`.

A new review is `pending`, or `approved` at once when setting `reviews_auto_approve` is on (default off). Editing: `approved` goes back to `pending` (stays `approved` under auto-approve), `rejected` becomes `pending` again, `hidden` stays hidden.

**Admin** (`reviews.view` reads, `reviews.moderate` writes; both are on `admin`, `product-manager` also has them):

| Method | Path | Notes |
|---|---|---|
| GET | `/admin/reviews` | Filters `status`, `rating`, `product` (numeric product id), `q` (title or body), `page`, `per_page`. `meta.counts` is `{ pending, approved, rejected, hidden }` over all reviews. Items: `{ id, rating, title, body, status, verified_purchase, product: { id, slug, name_en, name_bn }, customer: { id, name }, images, reply, moderated_by: { id, name } or null, moderated_at, created_at, updated_at }`. |
| POST | `/admin/reviews/{id}/approve`, `/reject`, `/hide` | No body. Returns the review. Audited `review.approved` etc.; asking for the state it already has changes nothing. |
| POST | `/admin/reviews/{id}/reply` | `{ reply_en?, reply_bn? }` (at least one, 2000 each): the public seller reply; sending again replaces it. |
| POST | `/admin/reviews/bulk` | `{ ids: [review ids] (1..100), action: approve|reject|hide }` gives `data: { "updated": n }`. |

### 5.42 Support tickets and the contact form (ENG-03)

Categories: `order`, `payment`, `delivery`, `return`, `product`, `other`; every ticket returns `category: { code, en, bn }`. Statuses: `open`, `pending_customer`, `resolved`, `closed`. Priorities (staff only): `low`, `normal`, `high`, `urgent`.

| Method | Path | Auth | Notes |
|---|---|---|---|
| POST | `/support/tickets` | guest or customer | `{ subject (3..200), category, message (5..5000), order_public_id?, name, phone, attachments? }`. A guest must send `name` and `phone` and cannot send `attachments`; a customer's own name and phone are used. `order_public_id` must be an order of the customer, or placed with the phone given (else `422` on that field). `attachments`: up to 3 `POST /uploads` ids with `purpose = support` (customers only). Throttled (5 per minute per customer or IP, `429 RATE_LIMITED`). `201` returns the ticket with its first message; the message names the `ticket_number` (`TKT-` and 8 characters). |
| GET | `/support/tickets/lookup?number=&phone=` | none | A guest reads a ticket with its number and phone. Not found or wrong phone is `404`. Throttled (10 per minute per IP). |
| GET | `/support/tickets` | customer | Own tickets, newest activity first, paginated. |
| GET | `/support/tickets/{id}` | customer | The ticket with `messages` (internal notes never included). |
| POST | `/support/tickets/{id}/messages` | customer | `{ message (2..5000), attachments? }`. Sets the status to `open`. A closed ticket is `422 TICKET_CLOSED`. |
| POST | `/support/tickets/{id}/close` | customer | Idempotent. |

```json
{ "id": "01J...", "ticket_number": "TKT-7KQ2M9XD", "subject": "Where is my parcel?",
  "category": { "code": "delivery", "en": "Delivery", "bn": "ডেলিভারি" }, "status": "open",
  "order": { "id": "01J...", "order_number": "ORD-20261129-AB12CD" },
  "last_message_at": "...", "closed_at": null, "created_at": "...",
  "messages": [ { "id": 1, "from": "customer", "body": "...", "attachments": [ { "url": "...", "thumbnail_url": "..." } ], "created_at": "..." },
                { "id": 2, "from": "support", "body": "...", "attachments": [], "created_at": "..." } ] }
```

**Admin** (`support.view` reads, `support.reply` writes; on `admin` and `customer-support`):

| Method | Path | Notes |
|---|---|---|
| GET | `/admin/support/tickets` | Filters `status`, `category`, `assignee` (staff id, or `none`), `q` (ticket number, subject, name, phone), `page`, `per_page`. `meta.counts` is `{ open, pending_customer, resolved, closed }`. Items: `{ id, ticket_number, subject, category, status, priority, customer: { id, name, phone, is_guest }, order, assigned_to: { id, name } or null, last_message_at, closed_at, created_at }`. |
| GET | `/admin/support/tickets/{id}` | The same plus `messages: [{ id, author_type (customer|staff), author_id, author_name, is_internal, body, attachments, created_at }]`, internal notes included. |
| POST | `/admin/support/tickets/{id}/reply` | `{ body }`. `201`, returns the ticket. Sets `pending_customer` and sends the SMS template `support_reply` (`{store}`, `{name}`, `{ticket_number}`) through Notifications after the save; an SMS failure never fails the reply. A closed ticket is `422 TICKET_CLOSED`. |
| POST | `/admin/support/tickets/{id}/note` | `{ body }`. An internal note: never shown to the customer, no SMS, status unchanged. |
| PATCH | `/admin/support/tickets/{id}` | Any of `assigned_to` (staff id or null), `status`, `priority`. Closing stamps `closed_at`, leaving `closed` clears it. Audited `support.updated`. |

### 5.26 Returns (RET-01, RET-02, RET-03)

State machine: APP_FLOW §7.4. Every move is a compare-and-set with an `expectedFrom` guard, writes an order history row (`machine = return`, note = the return number) and an audit row, and dispatches its event after commit (`ReturnRequested`, `ReturnApproved`, `ReturnRejected`, `ReturnCancelled`, `ReturnReceived`, `ReturnRefunded`).

| Method | Path | Auth | Notes |
|---|---|---|---|
| GET | `/returns/reasons` | none | `[{ code, label_en, label_bn }]`: `damaged`, `defective`, `wrong_item`, `wrong_size`, `not_as_described`. |
| POST ⟳ | `/orders/{id}/returns` | customer | Body below. `201` with the return. Rules in order: order is the caller's (`404`), delivered (`ORDER_NOT_DELIVERED`), within the window (`RETURN_WINDOW_CLOSED`), each line within what is returnable (`RETURN_QUANTITY_EXCEEDED`). |
| POST ⟳ | `/orders/returns` | guest | The same body plus `order_number` and `phone` (the tracking proof; a wrong pair is a generic `404`). 10/min per IP. Guests cannot attach `images` (uploads need an account). |
| GET | `/returns`, `/returns/{id}` | customer | Own returns, newest first (paginated) / one. |
| GET | `/admin/returns` | `returns.view` | Filters `status`, `q` (return number, order number, or 4+ digits of the phone), `date_from`, `date_to` (`Y-m-d`, created), `page`, `per_page`. Rows: `{ id, return_number, status, order: { id, order_number }, customer_id, customer_phone, item_count, refund_total, refund_method, created_at, received_at, refunded_at }`. |
| GET | `/admin/returns/{id}` | `returns.view` | The customer shape plus `customer_id`, `customer_phone`, `reviewed_by(_name)`, `received_by(_name)`, `refunds: [RefundView]`, `next_statuses`. |
| POST | `/admin/returns/{id}/approve` | `returns.manage` | `{ note? }`. requested -> approved. |
| POST | `/admin/returns/{id}/reject` | `returns.manage` | `{ reason }` (required, shown to the customer as `review_note`). requested -> rejected; the units become returnable again. |
| POST | `/admin/returns/{id}/cancel` | `returns.manage` | `{ note? }`. requested / approved / pickup_arranged -> cancelled. |
| POST ⟳ | `/admin/returns/{id}/receive` | `returns.manage` | `{ items: [{ id (return item id), resellable_quantity, damaged_quantity }], note? }`; an item left out received 0; at least one unit in total; per item at most the requested quantity. approved / pickup_arranged -> received. Resellable units go back to stock (`StockLedger::restock`, a `return` movement referenced `return` / return public id); damaged units are recorded (`damage` movement, `note = "damaged: n ..."`, no counter change); `order_items.returned_quantity` += received. The refund is recomputed on the received units. |
| POST ⟳ | `/admin/returns/{id}/refund` | `payments.refund` | `{ method, reference?, amount?, note? }`: `method` one of `bkash`, `nagad`, `bank`, `cash` (manual) or `original` (the payment's gateway; refused for COD with `REFUND_METHOD_UNAVAILABLE`); `reference` required for `bkash`, `nagad`, `bank`; `amount` (poisha) defaults to `refund_total` and cannot exceed it (`REFUND_EXCEEDS_RETURN`). A manual refund completes at once and the return moves received -> refunded; a gateway refund stays `pending` and the return moves when it completes. `201` with the admin return. |

`POST /orders/{id}/returns` body:

```json
{ "items": [{ "order_item_id": 812, "quantity": 1, "reason_code": "damaged", "note": "Box was crushed" }],
  "images": ["return/2026/11/01jf....jpg"],
  "refund_method": "bkash", "refund_account_number": "01711223344",
  "refund_account_name": null, "refund_bank_name": null }
```

`images`: up to 5 paths of the caller's own unattached uploads with purpose `return` (`POST /uploads`). `refund_method`: `bkash`, `nagad` (account = a Bangladeshi mobile number, stored as `8801XXXXXXXXX`) or `bank` (`refund_account_name` and `refund_bank_name` required).

Response (`data`, customer shape):

```json
{ "id": "01JF...", "return_number": "RET-7K3M9Q2X", "status": "requested",
  "order": { "id": "01JE...", "order_number": "ORD-4H8N2P6R" },
  "items": [{ "id": 31, "order_item_id": 812, "sku": "TS-RED-M", "name_en": "T-shirt", "name_bn": "টি-শার্ট",
              "variant_label_en": "Red / M", "variant_label_bn": "লাল / M", "quantity": 1,
              "reason_code": "damaged", "reason_en": "Damaged on arrival", "reason_bn": "পৌঁছানোর সময় ক্ষতিগ্রস্ত", "note": "Box was crushed",
              "received_quantity": 0, "resellable_quantity": 0, "damaged_quantity": 0,
              "refund_amount": { "amount": 100000, "currency": "BDT" } }],
  "images": [{ "path": "return/2026/11/01jf....jpg", "url": "https://...", "thumbnail_url": "https://..." }],
  "refund_preference": { "method": "bkash", "account_number": "8801711223344", "account_name": null, "bank_name": null },
  "items_refund_total": { "amount": 100000, "currency": "BDT" }, "delivery_refund": { "amount": 0, "currency": "BDT" },
  "refund_total": { "amount": 100000, "currency": "BDT" },
  "review_note": null, "created_at": "2026-11-29T10:00:00+00:00", "reviewed_at": null, "received_at": null,
  "refunded_at": null, "cancelled_at": null }
```

**Refund amount** (server-computed from the order item snapshot, `Returns\Support\RefundCalculator`): for a line with quantity `Q`, paid `P = line_total - discount_amount + (tax_inclusive ? 0 : tax_amount)`, units `a .. a+q` (where `a` is what earlier returns already brought back) are worth `floor(P x (a+q) / Q) - floor(P x a / Q)`, so a line's units always add up to exactly what was paid for it. The figure is an estimate at request and final at receive (on the received units). **Delivery charge:** not refunded, unless the setting `refund_delivery_charge_on_full_return` (default false) is on and, with this return, every unit of the order is back for `damaged` or `wrong_item` and no other return carried it already; then `delivery_refund` is the order's delivery charge.

### 5.27 Refunds (PAY-08)

There is no online gateway yet: COD money is given back by hand (bKash, Nagad, bank transfer or cash) and staff record it here. The code is gateway-ready: `method: original` on a payment whose provider has a driver creates a `pending` refund, a queued job calls `PaymentGateway::refund()` after commit and moves it to `completed` (payment settled, `RefundCompleted`) or `failed` (the amount is given back to the refundable balance).

| Method | Path | Auth | Notes |
|---|---|---|---|
| POST ⟳ | `/admin/payments/{id}/refunds` | `payments.refund` | `{ amount (poisha, required), method, reference?, note? }`, rules as for the return refund. `201` with a RefundView. Errors: `PAYMENT_NOT_COLLECTED`, `REFUND_EXCEEDS_PAYMENT`, `REFUND_METHOD_UNAVAILABLE`, `NOT_FOUND`. |
| GET | `/admin/refunds` | `payments.view` | Newest first. Filters `status` (`pending`, `completed`, `failed`), `method`, `q` (order number or phone), `date_from`, `date_to` (created). Rows: RefundView plus `staff_name`, `order: { id, order_number, customer_name, customer_phone }`, `return_id` (return public id or null). |

RefundView:

```json
{ "id": "01JG...", "payment_id": "01JE...", "amount": { "amount": 100000, "currency": "BDT" }, "method": "bkash",
  "status": "completed", "reference": "TRX123ABC", "note": "Sent to customer", "staff_id": 4,
  "completed_at": "2026-11-29T12:00:00+00:00", "created_at": "2026-11-29T12:00:00+00:00" }
```

A manual refund: one conditional update of `payments.refunded_amount` (never above the amount, a DB CHECK backs it), a `refunds` row `completed`, a `refund_transactions` row (`provider = manual`, the method and reference in `request_payload`), and the payment moves `paid -> partially_refunded`, or `-> refunded` once completed refunds equal the amount (history row `machine = payment`, audit `refund.created` and `payment.status_changed`), in one `DB::transaction(..., 3)`. `RefundCompleted` is dispatched after commit.

### 5.43 Admin tools: sort, bulk actions, imports and exports

Built together so the admin lists and screens need no extra round trips. Every endpoint is behind a staff token; the permission is checked in the FormRequest (or `can:`) and `403 FORBIDDEN` follows without it. Every write is audited.

**Sorting (all admin lists).** `?sort=` takes a comma list (at most three) of whitelisted keys, `-` in front for descending: `?sort=-grand_total,order_number`. An unknown key is `422 VALIDATION_FAILED` on `errors.sort`; a stable tie-break on the id is always added. Without `sort` each list keeps its old order.

| List | Whitelist | Default |
|---|---|---|
| `GET /admin/orders` | `placed_at`, `order_number`, `grand_total`, `status`, `customer_name` | `-placed_at` |
| `GET /admin/products` | `id`, `created_at`, `updated_at`, `name_en`, `status`, `min_price`, `sold_count` | `-id` |
| `GET /admin/inventory` | `variant_id`, `on_hand`, `reserved`, `available`, `low_stock_threshold` | `variant_id` |
| `GET /admin/customers` | `created_at`, `name`, `last_login_at`, `phone` | `-created_at` |
| `GET /admin/coupons` | `created_at`, `code`, `used_count`, `starts_at`, `ends_at`, `name_en` | `-created_at` |
| `GET /admin/staff` | `name`, `email`, `created_at`, `last_login_at` | `name` |
| `GET /admin/banners` | `sort_order`, `placement`, `title_en`, `starts_at`, `ends_at`, `created_at` | placement, sort order |
| `GET /admin/pages` | `id`, `slug`, `title_en`, `updated_at`, `created_at` | `id` |
| `GET /admin/home-sections` | `sort_order`, `type`, `created_at` | `sort_order` |
| `GET /admin/blocked-phones` | `created_at`, `phone` | `-created_at` |
| `GET /admin/shipments` | `booked_at`, `status`, `cod_amount`, `delivered_at`, `consignment_id` | `-booked_at` |
| `GET /admin/stock-movements` | `created_at`, `on_hand_delta`, `type` | `-created_at` |
| `GET /admin/coupons/{id}/redemptions` | `created_at`, `discount_amount` | `-created_at` |

**Bulk shape.** Every bulk endpoint answers `200` with the same body, each item tried on its own (a failure never stops the others):

```json
{ "success": true, "message": "Bulk action finished", "data": {
  "action": "confirm", "total": 3, "succeeded": 2, "failed": 1,
  "results": [
    { "id": "01J...", "success": true, "message": "Done" },
    { "id": "01J...", "success": false, "message": "...", "code": "INVALID_STATUS_TRANSITION" }
  ] } }
```

| Method | Path | Permission | Notes |
|---|---|---|---|
| GET | `/admin/shipments` | `shipments.view` | Paginated. Filters: `status`, `courier` (code, e.g. `manual`), `zone` (delivery zone code), `date_from`, `date_to` (booked, `Y-m-d`), `q` (consignment id contains, order number starts with, customer phone or name), `cod_unsettled=1` (delivered COD shipments not in any `cod_settlement_items` row), `sort`. `meta.counts` = `{ status: n }` for every status under the same filters **except** `status` (so tabs add up). Row: `{ id, order: { id, order_number, status, customer_name, customer_phone, delivery_zone_code }, courier, courier_name, consignment_id, tracking_url, status, cod_amount, cod_settled, booked_at, picked_up_at, delivered_at }`. |
| POST | `/admin/shipments/bulk` | `shipments.manage` | `{ ids: [shipment ids, max 100], action: pickup-requested\|picked-up\|in-transit\|out-for-delivery, note? }`. Each shipment goes through `TransitionShipment` (stock commit, events, audit): an illegal move is that item's `INVALID_STATUS_TRANSITION`; a shipment already there succeeds with "Shipment already in that status". Delivered, returned and cancel stay one by one (SHP-10 is the status half only: booking and labels for many orders wait for SHP-05). |
| POST | `/admin/orders/bulk` | `orders.manage` (`orders.cancel` for cancel) | `{ ids: [order ids, max 100], action: confirm\|process\|cancel, note?, reason (required for cancel) }`. The same actions as the one-by-one endpoints: the item errors are theirs (`INVALID_STATUS_TRANSITION`, `ORDER_NOT_CANCELLABLE`, `NOT_FOUND`). |
| GET | `/admin/orders` | `orders.view` | New filters: `district_id`, `courier` (code), `has_shipment` (bool), `coupon_code`, `min_total`, `max_total` (poisha), plus `sort`. |
| GET | `/admin/coupons/{id}/redemptions` | `coupons.view` | Paginated. Filter `state=active\|released` (released = the order was cancelled and the use given back). Row: `{ id, order_id, order_number, customer_phone, discount_amount, delivery_discount, state, redeemed_at, released_at }`. |
| POST | `/admin/coupons/{id}/duplicate` | `coupons.manage` | `201`, `{ code? }`. A copy with the same terms and scopes, **inactive**, `used_count` 0. Default code `<CODE>-COPY` (then `-COPY2` ...). Audited `coupon.duplicated`. |
| POST | `/admin/coupons/bulk-generate` | `coupons.manage` | `201`. The fields of a coupon without `code`, plus `prefix` (2-20 of `A-Z 0-9 _ -`) and `count` (1-500). Codes `PREFIX-XXXXXXXX` (8 characters, no 0/O/1/I), unique. Body of `data` is the list of created coupons. One audit row `coupon.bulk_generated`. |
| GET | `/admin/stock-movements` | `inventory.view` | The ledger across variants, paginated. Filters: `type`, `variant_id`, `sku` (contains, also matches product names), `staff_id`, `date_from`, `date_to`, `sort`. Row: the variant ledger row plus `variant_id`, `sku`, `product_name_en/bn`, `variant_label_en/bn`, `staff_name`. |
| POST ⟳ | `/admin/inventory/bulk-adjust` | `inventory.adjust` | `{ items: [{ variant_id, quantity, reason }] }` (max 200; `quantity` is a signed change, never 0). Each through the adjust action. Result `id` = variant id; a decrease below what is reserved is `OUT_OF_STOCK`. |
| POST ⟳ | `/admin/inventory/import` | `inventory.adjust` | `multipart/form-data`: `file` (CSV with `sku,quantity`, UTF-8, max 2000 rows), `mode` = `set` (on hand becomes the quantity) or `add` (the quantity is added, may be negative), `dry_run` (bool). Answer: `{ dry_run, mode, total, valid, unchanged, invalid, applied, rows: [{ row, sku, quantity, variant_id, current, new, status: ok\|unchanged\|applied\|error, code, message }] }`. A dry run writes nothing; a real run applies each valid row (own transaction, ledger and audit row) and reports the rest. Use a new `Idempotency-Key` for the real run after a dry run. |
| GET | `/admin/inventory` | `inventory.view` | Unchanged, plus `sort`. **Low stock** now uses the setting `low_stock_default_threshold` (int, default 5) for a variant without its own threshold: a row has `effective_low_stock_threshold`, `is_low_stock` = available at or below it, and `?low_stock=1`, the dashboard and `StockAlerts` agree. |
| GET | `/admin/permissions` | `staff.view` | `[{ module, label_en, label_bn, permissions: [{ name, label_en, label_bn }] }]` grouped by area. |
| GET | `/admin/roles` | `staff.view` | `[{ id, name, is_built_in, staff_count, permissions }]`. |
| POST | `/admin/roles` | `roles.manage` | `201`, `{ name (a-z 0-9 -, unique, not super-admin), permissions: [names] }`. Audited `role.created`. |
| PUT | `/admin/roles/{id}` | `roles.manage` | `{ name, permissions }` replaces both. A built-in role keeps its name (`409 ROLE_PROTECTED`); `super-admin` cannot be changed (`409 ROLE_PROTECTED`); you cannot edit a role you hold (`403 FORBIDDEN`); a permission you do not hold yourself cannot be added (`403 FORBIDDEN`, `errors.permission`). Audited `role.updated`. |
| DELETE | `/admin/roles/{id}` | `roles.manage` | `409 ROLE_IN_USE` while staff hold it, `409 ROLE_PROTECTED` for `admin` and `super-admin`, `403` for your own role. Audited `role.deleted`. |
| GET | `/admin/customers/{id}/addresses` | `customers.view` | The customer's saved addresses (the shape of §5.40). |
| GET | `/admin/products` | `catalog.view` | New filters: `stock=in\|low\|out` (some variant in that state: out = available 0, low = available above 0 and at or below its threshold, in = above), `min_price`, `max_price` (poisha, the product's price range reaches that far), `featured` (bool), plus `sort`. |
| POST | `/admin/products/bulk` | `catalog.manage` | `{ ids (max 100), action: activate\|deactivate\|delete\|set_category\|set_brand, category_id?, brand_id? }`. `deactivate` archives. `set_brand` with `brand_id: null` removes the brand. Each through the single-product action, so a delete of a product with stock is that item's `VARIANT_HAS_STOCK`. Result `id` = product id. |
| POST | `/admin/products/{id}/duplicate` | `catalog.manage` | `201`, the new product (admin shape): draft, slug `<slug>-copy` (`-copy-2` ...), SKUs `<sku>-COPY` (`-COPY2` ...), same texts, SEO, categories, brand, attributes and prices, zero stock, not featured, **no images** (files belong to one product). |
| GET | `/admin/products/export` | `catalog.view` | CSV download, UTF-8 with a BOM, one row per variant, the list filters (`q`, `status`, `category_id`, `brand_id`, `stock`, prices, `featured`, `sort`) apply. Columns: `sku, slug, name_en, name_bn, category_slug, brand_slug, regular_price, selling_price, purchase_cost, status`; prices are taka with two decimals (the one place money is not poisha: it is a spreadsheet). |
| POST | `/admin/products/import` | `catalog.manage` | `multipart/form-data`: `file` (the export's columns, max 1000 rows, only `sku` is mandatory), `dry_run` (bool). SKU exists: the variant's prices and the product's names, category, brand and status change (filled columns only). SKU is new: a product with that one variant is created (draft unless `status`); it needs `name_en`, `name_bn`, `category_slug`, `regular_price`, `selling_price`. Stock never changes. Answer: `{ dry_run, total, valid, invalid, to_create, to_update, applied, rows: [{ row, sku, action: create\|update, variant_id, status: ok\|applied\|error, message }] }`. |
| GET | `/sitemap` | none | CMS-03 (reduced). `{ products, categories, brands, pages: [{ slug, updated_at }], generated_at }` of the public items only (active products, categories and brands, published pages). Cached ten minutes. |

**Product SEO.** `meta_title_en`, `meta_title_bn`, `meta_description_en`, `meta_description_bn` on `POST/PATCH /admin/products` and in the admin and public product JSON. The old `meta_title` / `meta_description` of `GET /products/{slug}` stay (they equal the English text); the admin form no longer takes them.

**Delivery zones** (`GET`, `PATCH /admin/delivery-zones/{id}`): each zone exposes and accepts `base_fee` (poisha), `eta_min_days` / `eta_max_days` (shown as `eta_days: { min, max }`), `cod_available` and `is_active`. A PATCH with only one end of the estimate is judged against the stored other end. There is no per-zone free-delivery override or weight tier (SHP-03 reduced); the store-wide `free_delivery_threshold` setting applies.

**Customers.** `AdminCustomerResource` (list, detail, block, unblock) gains `orders_count`, `total_spent` (money, cancelled orders excluded) and `last_order_at`, read through Orders' `CustomerOrders` contract (one query per page).

---

## 6. Endpoints to build

Paths follow SRS §8 unless noted. ⟳ = requires `Idempotency-Key`. "customer/guest" = works with a customer token or an `X-Guest-Token`.

### 6.1 Identity (remaining)

| Method | Path | Auth | Notes |
|---|---|---|---|
| DELETE | `/auth/account` | customer | Request deletion: anonymise the profile, keep orders. |

Saved addresses and sessions are **built** (§5.40). Staff management (FND-05, §5.21) and admin customers (FND-12, §5.22) are **built**.

### 6.2 Catalog

| Method | Path | Auth | Notes |
|---|---|---|---|
| GET | `/brands` | none | |
| CRUD | `/admin/products`, `/admin/attributes`, product images | `catalog.view` / `catalog.manage` | **Built**: see §5.10 and §5.11. Variants are written through the product's POST/PATCH, so there is no separate `/admin/products/{id}/variants` endpoint. |

The public `GET /products`, `GET /products/{slug}`, `q` search and `GET /products/search/suggest` are **built**: see §5.12.

### 6.3 Cart and wishlist

**Built**: see §5.14 and §5.15.

### 6.4 Checkout

**Built**: see §5.16. Still to build here: CHK-05 (`create_account: true` sends an OTP after the order; the field is accepted and ignored today).

### 6.5 Orders

**Built**: see §5.17 (customer list, detail, track, cancel; admin list, detail, confirm, process, cancel, notes). Still to build here:

| Method | Path | Auth | Notes |
|---|---|---|---|
| GET | `/orders/{id}/invoice` | customer | PDF (ORD-08). |

`shipments[]` and the `Ready to Ship` step are **built** (§5.19). The 12 `display_status` labels are `Pending Payment`, `Pending Confirmation`, `Confirmed`, `Processing`, `Ready to Ship`, `Shipped`, `Out for Delivery`, `Delivered`, `Cancelled`, `Return Requested`, `Returned`, `Refunded`.

### 6.6 Payments

| Method | Path | Auth | Notes |
|---|---|---|---|
| POST ⟳ | `/payments/{id}/retry` | customer/guest | New attempt on the same order; returns a new `redirect_url`. |
| GET | `/payments/{id}/status` | customer/guest | Polled by the return page until `paid` or `failed`. Triggers a provider query if still pending. |
| GET POST | `/payments/return/{provider}` | none | Browser return from the gateway. Verifies, then redirects to the storefront result page. |
| POST | `/payments/webhooks/{provider}` | provider signature | Stored in the inbox, acknowledged with 200, processed on the queue. |
| GET | `/admin/payments` | `payments.view` | |

### 6.7 Shipping

**Built** for the manual courier: booking, show and the status moves including cancel (§5.19). Still to build:

| Method | Path | Auth | Notes |
|---|---|---|---|
| GET | `/admin/couriers` | `shipments.view` | Enabled couriers with rates. |
| POST ⟳ | `/admin/orders/{id}/shipments` with an API courier | `shipments.manage` | SHP-05: the same endpoint, `courier` = an API courier; books on the `couriers` queue and returns the consignment id and tracking URL from the courier. |
| GET | `/admin/shipments/{id}/label` | `shipments.view` | PDF label. |
| POST | `/shipping/webhooks/{courier}` | courier signature | Inbox, then queue. |
| GET POST | `/admin/cod-settlements` | `cod-settlements.view` / `.manage` | Create from a courier statement (CSV upload) and reconcile per shipment. |

### 6.8 Returns, reviews, support, content

Reviews and support tickets are **built** (§5.41, §5.42).

| Method | Path | Auth | Notes |
|---|---|---|---|
| POST | `/admin/returns/{id}/arrange-pickup` | `returns.manage` | RET-04: book the reverse pickup (approved -> pickup_arranged). Returns and refunds themselves are **built**: §5.26, §5.27. |
| GET | `/notifications`, POST `/notifications/{id}/read` | customer | In-app inbox: **built**, §5.18b. |
| POST | `/devices` | customer | Register a push token. |
| CRUD | `/admin/promotions` (flash sales, PRM-04) | matching permission | Coupons are **built**: §5.20. Banners, home sections, pages and `GET /home` are **built**: §5.23. |

### 6.9 Reporting

The dashboard (RPT-01), the reports (RPT-02, RPT-03) and the CSV exports (RPT-04) are **built**: §5.24 and §5.24a. Not built: scheduled e-mailed reports, vendor reports.
