# API Contract (API_CONTRACT.md)

**Base URL:** `{APP_URL}/api/v1` (local: `http://localhost:8000/api/v1`)
**Status:** §1 to §5 describe endpoints that exist and are tested. §6 lists the endpoints each remaining module must deliver. Update this file in the same pull request that adds or changes an endpoint.

---

## 1. Conventions

| Topic | Rule |
|---|---|
| Format | JSON in, JSON out, UTF-8. The API answers JSON even without an `Accept` header. |
| Auth | `Authorization: Bearer <token>`. Customer tokens work on customer routes only, staff tokens on `/admin/*` only. |
| Language | `Accept-Language: en` or `bn` selects the language of `message`. Entities always carry both `name_en` and `name_bn`. |
| Money | `{ "amount": 145000, "currency": "BDT" }`. `amount` is an integer number of poisha (৳1,450.00). Requests send integer poisha. No decimals, no floats, anywhere. |
| Ids | Customers, orders, payments and returns are identified by an opaque string `id` (ULID). Catalogue items by `slug` or numeric id. |
| Time | ISO 8601, UTC: `2026-11-26T15:44:42+00:00`. |
| Pagination | `?page=1&per_page=20` (max 100). The response carries `meta`. |
| Idempotency | Endpoints marked ⟳ require `Idempotency-Key: <uuid>`. Use one key per user action and resend the same key on retry. A replay returns the original response with `Idempotent-Replayed: true`. |
| Guests | Guest carts and guest checkout send `X-Guest-Token: <opaque string the client generated and stored>`. |
| Tracing | Every response has `X-Request-Id`. Show it on error screens; it finds the request in the logs. |
| Rate limits | 120 requests per minute per user or IP. Auth endpoints 20 per minute, plus per-phone OTP limits. `429` responses carry `Retry-After`. |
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

**Catalog (implemented)**

| Code | Status | When |
|---|---|---|
| `CATEGORY_INVALID_PARENT` | 422 | A category was moved under itself or one of its own descendants. |
| `CATEGORY_HAS_CHILDREN` | 409 | Delete refused: the category still has subcategories. |
| `CATEGORY_HAS_PRODUCTS` | 409 | Delete refused: a product (any status, not deleted) lists the category as primary or additional. |
| `BRAND_HAS_PRODUCTS` | 409 | Delete refused: a product (any status, not deleted) uses the brand. |
| `ATTRIBUTE_IN_USE` | 409 | Delete refused: a variant (removed variants included) uses the attribute or value. |
| `VARIANT_HAS_STOCK` | 409 | A product update would remove a variant that still has stock on hand (and so possibly reserved). `errors.skus` lists them. Adjust the stock to zero (INV-05) or deactivate the variant instead. |

**Inventory (implemented: INV-01 to INV-03)**

| Code | Status | When |
|---|---|---|
| `OUT_OF_STOCK` | 409 | A reservation (place-order, cart checks later) or a stock decrease asked for more than is available (`on_hand - reserved`). Nothing was reserved: all lines or none. `errors.lines` has one entry per short line: `{ "variant_id": 12, "requested": 3, "available": 1 }`. |

```json
{ "success": false, "message": "Some items are no longer available in the quantity requested.", "code": "OUT_OF_STOCK",
  "errors": { "lines": [{ "variant_id": 12, "requested": 3, "available": 1 }, { "variant_id": 15, "requested": 1, "available": 0 }] } }
```

Product and variant invariants (selling above regular, duplicate SKU, duplicate combination, mixed attribute sets, two defaults, a variant id of another product, an incomplete image reorder) are reported as `VALIDATION_FAILED` with field paths such as `errors["variants.1.sku"]`, so the admin form can mark the field.

**Reserved for the modules to come**

| Code | Status | Module |
|---|---|---|
| `PRODUCT_UNAVAILABLE` | 409 | Catalog, Cart |
| `QUANTITY_LIMIT_EXCEEDED` | 422 | Cart |
| `COUPON_INVALID`, `COUPON_EXPIRED`, `COUPON_MIN_SPEND`, `COUPON_USAGE_LIMIT` | 422 | Promotions |
| `CART_EMPTY` | 422 | Checkout |
| `CHECKOUT_TOTAL_CHANGED` | 409 | Checkout. The quote differs from `expected_total`; `data` carries the new quote. |
| `COD_NOT_AVAILABLE` | 422 | Checkout: zone, order value or product rule |
| `ORDER_NOT_CANCELLABLE`, `INVALID_STATUS_TRANSITION` | 409 | Orders |
| `PAYMENT_INIT_FAILED`, `PAYMENT_NOT_VERIFIED`, `PAYMENT_ALREADY_COMPLETED` | 422 / 409 | Payments |
| `REFUND_EXCEEDS_PAYMENT` | 422 | Payments |
| `COURIER_BOOKING_FAILED` | 422 | Shipping |
| `RETURN_WINDOW_CLOSED`, `RETURN_QUANTITY_EXCEEDED` | 422 | Returns |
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

Keys, types and defaults (from CONTEXT §6): `free_delivery_threshold` money 200000, `cod_limit` money 1500000, `return_window_days` int 7, `vat_rate_bp` int 0 (basis points), `store_name` string, `store_phone`, `store_email`, `store_address` string (empty by default).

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

---

## 6. Endpoints to build

Paths follow SRS §8 unless noted. ⟳ = requires `Idempotency-Key`. "customer/guest" = works with a customer token or an `X-Guest-Token`.

### 6.1 Identity (remaining)

| Method | Path | Auth | Notes |
|---|---|---|---|
| GET POST | `/addresses` | customer | Saved addresses. |
| PUT DELETE | `/addresses/{id}` | customer | |
| GET | `/auth/sessions`, DELETE `/auth/sessions/{id}` | customer | List and revoke tokens (SRS §1.4 "view login sessions"). |
| DELETE | `/auth/account` | customer | Request deletion: anonymise the profile, keep orders. |
| GET POST | `/admin/staff` | `staff.view` / `staff.manage` | |
| PUT | `/admin/staff/{id}`, `/admin/staff/{id}/roles` | `staff.manage` / `roles.manage` | Audited. |
| GET | `/admin/customers`, `/admin/customers/{id}` | `customers.view` | |
| POST | `/admin/customers/{id}/block` | `customers.manage` | |

### 6.2 Catalog

| Method | Path | Auth | Notes |
|---|---|---|---|
| GET | `/brands` | none | |
| GET | `/home` | none | Banners and configured sections in one call, cached. Replaces `/products/featured`, `/best-selling`, `/new-arrivals`, which exist as `sort`/filter values on `/products`. |
| CRUD | `/admin/products`, `/admin/attributes`, product images | `catalog.view` / `catalog.manage` | **Built**: see §5.10 and §5.11. Variants are written through the product's POST/PATCH, so there is no separate `/admin/products/{id}/variants` endpoint. |

The public `GET /products`, `GET /products/{slug}`, `q` search and `GET /products/search/suggest` are **built**: see §5.12.

### 6.3 Cart and wishlist

| Method | Path | Auth | Notes |
|---|---|---|---|
| GET | `/cart` | customer/guest | Repriced on every read. Lines flag `price_changed` and `quantity_adjusted`. |
| POST | `/cart/items` | customer/guest | `{ variant_id, quantity }`. Adds to an existing line. |
| PUT | `/cart/items/{id}` | customer/guest | `{ quantity }`. |
| DELETE | `/cart/items/{id}`, `/cart` | customer/guest | |
| POST | `/cart/coupon`, DELETE `/cart/coupon` | customer/guest | Replaces SRS `/checkout/apply-coupon`: the coupon belongs to the cart. |
| POST | `/cart/merge` | customer + `X-Guest-Token` | Call once right after sign-in. |
| GET POST | `/wishlist`, `/wishlist/items` | customer | |
| DELETE | `/wishlist/items/{product_id}` | customer | |

Every cart response is the whole cart with totals, so the client never computes money:

```json
{
  "items": [ { "id": 1, "variant_id": 55, "sku": "...", "name_en": "...", "name_bn": "...", "variant_label": "Midnight Black", "image": "...", "quantity": 1, "max_quantity": 5, "unit_price": {"amount": 3699000, "currency": "BDT"}, "line_total": {"amount": 3699000, "currency": "BDT"}, "price_changed": false, "quantity_adjusted": false } ],
  "coupon": { "code": "EID10", "discount": {"amount": 50000, "currency": "BDT"} },
  "subtotal": {"amount": 3699000, "currency": "BDT"},
  "discount_total": {"amount": 50000, "currency": "BDT"},
  "item_count": 1
}
```

### 6.4 Checkout

| Method | Path | Auth | Notes |
|---|---|---|---|
| GET | `/payment/methods?upazila_id=` | customer/guest | Methods available for this cart and address, with the reason when COD is unavailable. |
| POST | `/checkout/calculate` | customer/guest | `{ upazila_id, payment_method }` gives the authoritative quote: lines, subtotal, discount, delivery charge, tax, grand total, ETA. |
| POST ⟳ | `/checkout/place-order` | customer/guest | See below. |

`POST /checkout/place-order`

```json
{
  "customer": { "name": "Tanvir Ahmed", "phone": "01822334455", "email": null },
  "address": { "upazila_id": 312, "address_line": "Joleshwari Tala, Holding 12", "landmark": null },
  "payment_method": "cod",
  "expected_total": { "amount": 570000, "currency": "BDT" },
  "note": null,
  "create_account": false
}
```

The server takes the lines and the coupon from the cart. Response `201`:

```json
{
  "order": { "id": "01M8...", "order_number": "ORD-7K3M9Q2X", "display_status": "Pending Confirmation", "grand_total": {"amount": 570000, "currency": "BDT"} },
  "payment": { "id": "01M9...", "status": "pending", "redirect_url": null }
}
```

For online methods `redirect_url` is the gateway page and the order starts at `pending_payment`. Errors: `CART_EMPTY`, `OUT_OF_STOCK`, `COUPON_*`, `COD_NOT_AVAILABLE`, `LOCATION_NOT_SERVICEABLE`, `CHECKOUT_TOTAL_CHANGED`.

SRS `/checkout/validate` and `/checkout/delivery-options` are folded into `/checkout/calculate`.

### 6.5 Orders

| Method | Path | Auth | Notes |
|---|---|---|---|
| GET | `/orders` | customer | Own orders, paginated. |
| GET | `/orders/{id}` | customer | 404 if not the owner. |
| POST | `/orders/track` | none | `{ order_number, phone }`. Guest tracking. Throttled to 10 per minute per IP; the same generic `NOT_FOUND` for a wrong number or a wrong phone. |
| POST ⟳ | `/orders/{id}/cancel` | customer | Allowed before dispatch. Releases stock, triggers refund if paid. |
| GET | `/orders/{id}/invoice` | customer | PDF. |
| GET | `/admin/orders` | `orders.view` | Filters: `display_status`, `payment_status`, `payment_method`, `courier`, `date_from`, `date_to`, `q` (order number, phone, name). |
| GET | `/admin/orders/{id}` | `orders.view` | Includes history, notes, payments, shipments. |
| POST | `/admin/orders/{id}/confirm`, `/process`, `/ready` | `orders.manage` | One endpoint per transition, not a free-form status field (replaces SRS `PUT /admin/orders/{id}/status`). |
| POST | `/admin/orders/{id}/cancel` | `orders.cancel` | `{ reason }`. |
| POST | `/admin/orders/{id}/notes` | `orders.manage` | |

Order shape adds to the storefront's current `Order` type: `id` (ULID), `display_status` (one of the 12 labels), `status`, `payment_status`, `shipments[]` (courier, consignment id, tracking URL, status), `timeline[]` (`display_status`, `occurred_at`, `note`).

### 6.6 Payments

| Method | Path | Auth | Notes |
|---|---|---|---|
| POST ⟳ | `/payments/{id}/retry` | customer/guest | New attempt on the same order; returns a new `redirect_url`. |
| GET | `/payments/{id}/status` | customer/guest | Polled by the return page until `paid` or `failed`. Triggers a provider query if still pending. |
| GET POST | `/payments/return/{provider}` | none | Browser return from the gateway. Verifies, then redirects to the storefront result page. |
| POST | `/payments/webhooks/{provider}` | provider signature | Stored in the inbox, acknowledged with 200, processed on the queue. |
| GET | `/admin/payments` | `payments.view` | |
| POST ⟳ | `/admin/payments/{id}/refunds` | `payments.refund` | `{ amount, reason, method }`. Audited. |

### 6.7 Shipping

| Method | Path | Auth | Notes |
|---|---|---|---|
| GET | `/admin/couriers` | `shipments.view` | Enabled couriers with rates. |
| POST ⟳ | `/admin/orders/{id}/shipments` | `shipments.manage` | Book a parcel: `{ courier, weight_grams, note }`. Returns consignment id and tracking URL. |
| POST | `/admin/shipments/{id}/cancel` | `shipments.manage` | |
| GET | `/admin/shipments/{id}/label` | `shipments.view` | PDF label. |
| POST | `/shipping/webhooks/{courier}` | courier signature | Inbox, then queue. |
| GET POST | `/admin/cod-settlements` | `cod-settlements.view` / `.manage` | Create from a courier statement (CSV upload) and reconcile per shipment. |

### 6.8 Returns, reviews, support, content

| Method | Path | Auth | Notes |
|---|---|---|---|
| POST ⟳ | `/orders/{id}/returns` | customer | `{ items: [{ order_item_id, quantity }], reason_code, description, images[] }`. |
| GET | `/returns`, `/returns/{id}` | customer | |
| POST | `/admin/returns/{id}/approve`, `/reject`, `/receive` | `returns.manage` | `receive` records condition per item and restocks. |
| GET | `/products/{slug}/reviews` | none | Approved only, with rating histogram. |
| POST | `/order-items/{id}/review` | customer | Only for delivered items; one per item. |
| PUT DELETE | `/reviews/{id}` | customer | Own review. |
| POST | `/admin/reviews/{id}/approve`, `/reject`, `/hide` | `reviews.moderate` | |
| GET POST | `/support/tickets`, POST `/support/tickets/{id}/messages` | customer | |
| GET POST | `/admin/support/tickets...` | `support.view` / `support.reply` | |
| GET | `/pages/{slug}` | none | CMS page. |
| GET | `/notifications`, POST `/notifications/{id}/read` | customer | In-app inbox. |
| POST | `/devices` | customer | Register a push token. |
| CRUD | `/admin/coupons`, `/admin/promotions`, `/admin/banners`, `/admin/home-sections`, `/admin/pages` | matching permission | |

### 6.9 Reporting

| Method | Path | Permission |
|---|---|---|
| GET | `/admin/dashboard` | `reports.view` |
| GET | `/admin/reports/sales`, `/orders`, `/inventory`, `/cod` | `reports.view` |
| GET | `/admin/inventory`, POST `/admin/inventory/adjustments` | `inventory.view` / `inventory.adjust` |

Exports are generated by a queued job and downloaded from a signed URL.
