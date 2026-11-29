# System Architecture (ARCHITECTURE.md)

**Project:** Bangladesh E-Commerce & Marketplace Platform
**Version:** 1.0 (2026-11-26)
**Status:** Foundation built and tested. Business modules are specified here and listed as tasks in `docs/tasks/`.

This is the document to read before writing backend code. It says how the system is shaped, what already exists, and what each remaining module must do. The reasons behind each choice are in `docs/ARD.md`.

---

## 1. The system in one page

```
 Next.js storefront      Next.js admin        Flutter apps (later)
 (frontend/, public)   (frontend/src/app/admin)
        \                     |                    /
         \   HTTPS + JSON, Bearer tokens, /api/v1  /
          v                   v                   v
        +-------------------------------------------+
        |        Laravel 13 API  (backend/)         |
        |  Platform kernel  +  Modules              |
        +-------------------------------------------+
            |              |                 |
        MySQL 8.4       Redis 7        Queue workers  --->  SMS, payment gateways,
     (all business    (cache, rate    (same codebase)       couriers, object storage
         data)       limits, queues)
```

- One Laravel application, one MySQL database. No microservices (ADR-008).
- Laravel returns JSON only. Both the storefront and the admin are the existing Next.js app (ADR-017).
- Every business rule runs on the server. Clients send identifiers and quantities; they never send prices, totals or statuses (ADR-014).

**Runtime versions in the repository today:** PHP 8.5, Laravel 13, MySQL 8.4, Redis 7, Pest 4, Sanctum, spatie/laravel-permission 8. The project documents say "Laravel 12+"; 13 is the current stable release and is what `composer create-project` installed.

---

## 2. Repository layout

```
backend/
├── app/
│   ├── Platform/                 Shared technical kernel. Knows nothing about commerce.
│   │   ├── Money/                Money value object + Eloquent cast
│   │   ├── Http/                 ApiResponse, ApiException, ExceptionRenderer, middleware
│   │   ├── Idempotency/          `idempotent` route middleware + its table
│   │   ├── Audit/                Audit::record() + audit_logs
│   │   ├── Sms/                  SmsGateway contract, log driver, SendSmsJob
│   │   ├── Support/              BdPhone, HasPublicId
│   │   ├── Modules/              ModuleServiceProvider (base class for every module)
│   │   └── Console/              make:module
│   ├── Modules/
│   │   ├── Geo/                  BUILT  divisions, districts, upazilas, delivery zones
│   │   ├── Identity/             BUILT  customers (OTP), staff, roles, permissions
│   │   ├── Catalog/              BUILT  brands (the generated CRUD reference), categories, products, variants, attributes, images, public reads, search
│   │   ├── Settings/, Media/     BUILT  admin settings, uploads
│   │   ├── Inventory/            BUILT  stock counters, reservations, ledger, admin stock
│   │   ├── Cart/                 BUILT  carts, wishlist
│   │   ├── Promotions/           BUILT  coupons: admin CRUD, DiscountCalculator, redemption (flash sales to build)
│   │   ├── Checkout/             BUILT  quote, payment methods, place-order (no tables)
│   │   ├── Orders/               BUILT  orders, items, addresses, vendor orders, history, lifecycle (no endpoints yet)
│   │   ├── Payments/             BUILT  payments and the gateway contract; COD driver only
│   │   └── Shipping/             BUILT  shipments, tracking events, courier contract; manual courier only
│   └── Providers/AppServiceProvider.php
├── bootstrap/app.php             Middleware, exception rendering, API prefix
├── bootstrap/providers.php       One line per module
├── config/platform.php           OTP, token lifetimes, SMS driver
├── database/migrations/          Platform tables only (jobs, cache, tokens, permissions, audit, idempotency)
├── routes/api.php                Platform routes only (/health)
├── routes/console.php            Scheduled jobs
├── tests/                        Pest. Feature/<Module>/, Unit/
├── stubs/module-crud/            Templates used by make:module-crud
└── database/setup/               SQL that creates the local databases
```

A module has the same shape every time:

```
app/Modules/<Name>/
├── <Name>ServiceProvider.php     extends ModuleServiceProvider; binds Contracts
├── Routes/api.php                -> /api/v1/...         public and customer routes
├── Routes/admin.php              -> /api/v1/admin/...   always behind auth:staff
├── Http/Controllers/             thin: validate, call one Action, return a Resource
├── Http/Controllers/Admin/
├── Http/Requests/                FormRequest per write endpoint
├── Http/Resources/               the JSON shape; the only place it is defined
├── Actions/                      one class per use case; all business rules live here
├── Models/                       Eloquent models for the tables this module owns
├── Contracts/                    interfaces other modules may depend on
├── Events/                       facts other modules may listen to
└── Database/{Migrations,Seeders}/
```

---

## 3. The rules

These are enforced by `tests/Feature/Platform/ArchitectureTest.php` where a test can enforce them, and by code review otherwise.

| # | Rule | Enforced by |
|---|---|---|
| 1 | A module imports another module only from its `Contracts\` or `Events\` namespace. | test |
| 2 | `App\Platform` never imports `App\Modules`. | test |
| 3 | `env()` is called only in `config/*.php`. | test |
| 4 | No `float` or `double` column in any migration. | test |
| 5 | Money in PHP is a `Money` object. Money in JSON is `{amount, currency}` with integer poisha. | `MoneyCast` throws; review |
| 5a | The layers are Route, FormRequest, Controller, Action, Model, Resource. No repository classes (ADR-021). | review |
| 6 | Controllers contain no business logic and build no JSON by hand. They return `ApiResponse::*`. | review |
| 7 | Business failures throw `ApiException` with a code from `docs/API_CONTRACT.md` §4. | review |
| 8 | Only the owning module writes to its tables. | review |
| 9 | Anything that changes money, stock or order state runs inside `DB::transaction` and writes its history or ledger row in that same transaction. | review + tests |
| 10 | No third-party HTTP call inside a database transaction or (payment initiation aside) inside a request. Use a queued job dispatched after commit. | review |
| 11 | Every POST that creates an order, payment, refund or stock movement carries the `idempotent` middleware. | review |
| 12 | Customer-owned records are exposed by `public_id` (ULID), never by auto-increment id. | review |
| 13 | Every admin route names a permission (`->middleware('can:x.y')` or `authorize()` in the FormRequest). | review |
| 14 | Every endpoint has a feature test for the success path, the main failure path and the permission check. | review |

---

## 4. Request lifecycle

```
Request
  -> HandleCors                 origins from FRONTEND_URLS
  -> ForceJsonResponse          the API never returns HTML
  -> AssignRequestId            X-Request-Id in the response, in every log line, in audit rows
  -> SetLocale                  Accept-Language: en | bn  (language of `message` only)
  -> throttle:api               120 requests / minute per user or IP
  -> auth:customer | auth:staff when the route requires it
  -> can:<permission>           admin routes
  -> idempotent                 money-moving POSTs
  -> FormRequest                validation + authorization
  -> Controller -> Action       the Action owns the transaction and the rules
  -> Resource -> ApiResponse    the envelope
Any exception -> ExceptionRenderer -> error envelope with a stable `code`
```

`Model::shouldBeStrict()` is on outside production: lazy loading (N+1), unfillable attributes and reads of unloaded columns throw during development and tests instead of failing quietly.

---

## 5. What the foundation already provides

| Capability | Where | Use it like this |
|---|---|---|
| API envelope | `Platform/Http/ApiResponse` | `return ApiResponse::success(FooResource::make($foo));` |
| Paginated lists | same | `return ApiResponse::paginated($query->paginate(20), FooResource::class);` |
| Business errors | `Platform/Http/ApiException` | `throw new ApiException('OUT_OF_STOCK', __('Only :n left', ['n' => 2]), 409);` |
| Money | `Platform/Money` | `'price' => MoneyCast::class`, `$price->times($qty)->percentage(1000)` |
| Idempotency | `Platform/Idempotency` | `Route::post(...)->middleware('idempotent')` |
| Audit trail | `Platform/Audit/Audit` | `Audit::record('product.price_changed', $variant, $old, $new);` |
| SMS | `Platform/Sms` | `SendSmsJob::dispatch($phone, $text);` |
| Phone numbers | `Platform/Support/BdPhone` | `BdPhone::normalize($input)` gives `8801XXXXXXXXX` or null |
| Public ids | `Platform/Support/HasPublicId` | `use HasPublicId;` plus a `public_id` ULID column |
| Customer auth | `Modules/Identity` | `->middleware('auth:customer')`, `$request->user()` is a `Customer` |
| Staff auth and permissions | `Modules/Identity` | `auth:staff` is automatic in `Routes/admin.php`; add `can:orders.manage` |
| Permission catalogue | `Identity/Support/Permissions` | add the constant, map it to roles, re-seed |
| Locations and zones | `Modules/Geo` | inject `Geo\Contracts\DeliveryZoneResolver` |
| Module scaffold | `Platform/Console` | `php artisan make:module Catalog` |
| Full CRUD slice | `Platform/Console`, `stubs/module-crud` | `php artisan make:module-crud Catalog Category` |
| Page size | `Platform/Http/Pagination` | `->paginate(Pagination::perPage($request))` |
| Test helpers | `tests/Pest.php` | `actingAsCustomer()`, `actingAsStaff('order-manager')` |

---

## 6. Module map

Build order follows the arrows. Each module's tables are in `docs/DATABASE.md`, its endpoints in `docs/API_CONTRACT.md`, its tasks in `docs/tasks/`.

```
Platform ─┬─ Geo ───────────┐
          ├─ Identity ──────┤
          │                 v
          ├─ Catalog ──> Inventory ──> Cart ──> Checkout ──> Orders ──┬─> Payments
          │      │                                 ^                  ├─> Shipping ──> COD settlement
          │      └──> Promotions ──────────────────┘                  ├─> Returns ──> Refunds (Payments)
          │                                                           └─> Notifications
          ├─ Engagement (reviews, support tickets)
          ├─ Cms (banners, pages, home sections)
          ├─ Reporting (read-only)
          └─ Marketplace (dormant: house vendor only)
```

| Module | Owns | Public contract other modules use | Status |
|---|---|---|---|
| **Geo** | divisions, districts, upazilas, delivery zones | `DeliveryZoneResolver::forUpazila()` (the zone model); `areaForUpazila()` returns a `DeliveryArea` DTO: the upazila, district and division with names in both languages plus the zone code, fee, ETA and COD flag (Checkout prices delivery and freezes the address from it) | built |
| **Identity** | customers, staff, OTP, roles, permissions, addresses | `auth:customer`, `auth:staff` guards; `StaffDirectory::names(ids)`; event `CustomerVerified` (after every OTP sign-in; Orders links guest orders to the account); staff management and admin customers (FND-05, FND-12); `CustomerStatistics` | built (addresses: FND-04) |
| **Catalog** | brands, categories, products, variants, attributes, images | `ProductCatalog::variantsForSale(ids)` returns price, name and snapshot data (CAT-08); `ProductCatalog::liveVariantIds(after, limit)` pages variant ids; `ProductCatalog::publicCards(productIds)` returns the storefront card JSON of the visible products (wishlist); event `VariantCreated` (synchronous, inside the product transaction) | built (CAT-01 to CAT-09): tables, admin, contract, public reads, search |
| **Inventory** | locations, stock counters, reservations, movement ledger | `StockLedger`: writes `reserve / release / expire / commit / restock / adjust`, reads `expiredReferences(now)`, reads `available(ids)`, `inStockVariantIds()` (a subquery for SQL filters), `variantsHoldingStock(ids)` (locks), `ensureCounters(ids)`; listens to Catalog's `VariantCreated` | built (INV-01 to INV-05; `inventory:expire-reservations` every minute cancels lapsed unpaid orders through `OrderCancellation`); alerts to build (INV-06) |
| **Promotions** | coupons, coupon scopes, redemptions; flash sales (PRM-04) | `DiscountCalculator::apply(DiscountDraft): DiscountResult` (`valid`, `discount`, `errorCode`, `message`, `details`, `freeDelivery`, `eligibleVariantIds` for a scoped coupon; the draft carries `customerId` and `phone`), bound to `CouponDiscountCalculator`, which gathers the facts and hands them to the pure `Support\CouponRules`. Cart calls it on every cart read, Checkout at calculate and place-order. `CouponRedemptions::redeem(NewRedemption)` (place-order, after the order row: conditional `used_count + 1`, per-phone limit with a locking read, redemption row) and `release(orderId)` (called by Orders' `CancelOrder` inside the cancellation transaction; exactly once by claiming `released_at`). Uses Catalog's `ProductCatalog::categoryIdsForProducts / existingProductIds / existingCategoryIds` and Orders' `PastOrders::hasOrdered` (first-order coupons). Admin `/admin/coupons`, public `GET /coupons` | built (PRM-01 to PRM-03); flash sales to build (PRM-04) |
| **Cart** | carts, cart items, wishlist | `CartReader::forRequest(Request)` and `forCustomer(int)` return a `PricedCart` (lines with `VariantSnapshot`, quantity, line total, subtotal, discount, total); `forCheckout(Request)` does the same after locking the cart row (`FOR UPDATE`, so two place-orders on one cart serialise); `clearForRequest(Request)` empties the cart (lines and coupon) inside the caller's transaction | built (CRT-01 to CRT-06) |
| **Checkout** | nothing persistent: it orchestrates Cart, Promotions, Geo, Inventory, Orders and Payments | none (nobody depends on it). Inside: `Support\QuoteCalculator` (the one pure quote: lines, subtotal, discount spread per line, delivery with the free-delivery threshold, VAT per line, grand total, COD availability), `Actions\BuildQuote` (gathers its inputs), `Actions\PlaceOrder` (APP_FLOW §8 in one `DB::transaction(..., 3)`) | built (CHK-01 to CHK-04) |
| **Orders** | orders, items, address snapshots, status history, notes, vendor orders | `OrderWriter::create(NewOrder): PlacedOrder` and `findByIdempotencyKey(fingerprint)` (place-order writes and re-finds the order through it); `OrderCancellation::cancel / cancelIfUnpaid` (the one cancellation path: lifecycle, stock, coupon use, payment, in one transaction); `OrderLifecycle::transition(publicId, to, actor, note, expectedFrom)` and `statusOf(publicId)`; `OrderHistory::record()` (other machines' history rows); `PastOrders::hasOrdered(customerId, phone)` (first-order coupons); `Actor`, `OrderStatus`; events `OrderPlaced`, `OrderConfirmed`, `OrderCancelled` (all after commit). Inside: `OrderDisplayStatus`, `OrderTimeline`; `CustomerOrders` (history and totals for the admin customer screen), `PhoneBlocklist` (checked by Checkout), `OrderStatistics`; the COD risk check (`order_risk_checks`, `blocked_phones`, ORD-07 reduced scope: value threshold and blocklist) | built (ORD-01 to ORD-06, ORD-09: customer and admin endpoints, cancellation, guest-order linking); risk check, invoice and stale queues to build (ORD-07, ORD-08, ORD-10) |
| **Payments** | payments, attempts, callback inbox, refunds | `OrderPayments`: `methods()`, `method(code)`, `start(PaymentIntent)` (inside place-order), `transition(publicId, to, actor)`, `forOrders(ids)`, `orderIdsWithStatus(status)` (a subquery for the admin order filter); `PaymentGateway` driver contract (`initiate`, `handleReturn`, `handleCallback`, `query`, `refund`) with the COD driver; `PaymentStatus`. Payment history rows go to the order's `order_status_history` through `Orders\Contracts\OrderHistory`. Events `PaymentConfirmed`, `PaymentFailed`, `RefundCompleted` to come | built (PAY-01: tables, contract, COD driver, state machine); online providers to build |
| **Shipping** | couriers, area mappings, shipments, tracking events, COD settlements | `OrderShipments` (for Orders): `forOrders(ids)` (ShipmentView DTOs), `isDispatched(orderId, lock)` (the cancellation guard), `cancelBeforePickup(orderId, actor, reason)`, `allSettled(orderId)`; `CourierGateway` driver contract (`createParcel`, `cancelParcel`, `track`, `mapStatus`) with the `manual` driver; `ShipmentStatus`. Events (after commit) `ShipmentStatusChanged`, `ShipmentDispatched`, `ShipmentOutForDelivery`, `ShipmentDelivered`, `ShipmentReturned`. Depends on Orders' `OrderFulfilment`, `OrderLifecycle`, `OrderHistory`, Payments' `OrderPayments` (amount due) and Inventory's `StockLedger` (commit at pickup, restock on return, in the transition's transaction). Payments listens to Delivered/Returned (PAY-09: COD `paid` / `cancelled`), Orders to the same (SHP-07: `completed`); both queued | built (SHP-01, SHP-11, SHP-07, PAY-09 for the manual courier); courier APIs, areas, labels, webhooks, settlements to build |
| **Returns** | return requests and items | events `ReturnApproved`, `ReturnReceived` | to build |
| **Notifications** | templates, delivery log (SMS built: NTF-01, NTF-03); in-app inbox, email, push planned | listens to Orders events (and Shipping's when registered); reads order facts through `Orders\Contracts\OrderNotificationReader` and locale through `Identity\Contracts\CustomerLocales`; others call `Notifications\Contracts\Notify` | SMS built |
| **Engagement** | reviews, review images, support tickets and messages | none (uses Orders `DeliveredOrderItems` / `OrderLookup`, Catalog `ProductRatings`, Identity `CustomerDirectory`, Notifications `Notify`) | built |
| **Cms** | banners, home sections, pages | none yet: the home feed and pages are public endpoints. Reads `Catalog\Contracts\HomeCatalog` and `ProductCatalog::publicCards`; the cached `GET /home` is `Queries\HomeFeed` | built (CMS-01, CMS-02); SEO fields (CMS-03) to build |
| **Reporting** | no tables: read-only queries and exports | none. Reads the statistics contracts `Orders\OrderStatistics`, `Payments\PaymentStatistics`, `Shipping\DeliveryStatistics`, `Identity\CustomerStatistics`, `Catalog\CatalogStatistics`, `Inventory\StockAlerts` | dashboard built (RPT-01, cached 60 s); reports and exports to build (RPT-02 to RPT-04) |
| **Marketplace** | vendors, vendor users, commission rules, settlements | `VendorDirectory::house()` | house vendor seeded with Catalog |

**Catalog and Inventory.** The two depend on each other only through `Contracts` and `Events`, in a fixed split. Inventory reacts to Catalog (it listens to `Catalog\Events\VariantCreated` to create the counter row in the same transaction, pages variant ids through `ProductCatalog` for `inventory:backfill-counters`, and the admin stock list filters on `ProductCatalog::liveVariantIdsQuery(q)`, a subquery of live variant ids matching SKU or product name, then fetches names and thumbnails with `variantsForSale`). Catalog asks Inventory (through `Inventory\Contracts\StockLedger`): availability for the storefront (`Catalog\Queries\StockAvailability` is the only class that does, so the product list keeps a fixed query count: the `in_stock` filter and the card flag are one `EXISTS` subquery built on `inStockVariantIds()`, the detail page adds one `available()` query), and whether a variant it is about to remove, or a product it is about to delete, still holds stock (`variantsHoldingStock`, refused with `VARIANT_HAS_STOCK`). Neither module names the other's tables in PHP; the database foreign keys from `inventories` to `product_variants` are the only schema link.

**Place-order across modules.** Checkout depends on the contracts of Cart, Promotions, Geo, Inventory, Orders and Payments; Payments depends on Orders' contracts (`OrderHistory`, `Actor`); nothing depends on Checkout. Lock order inside place-order: the cart row, then the stock counters in ascending variant id, then the order inserts, then the coupon row (Promotions' conditional `used_count` update). Cancellation takes them in the same relative order (stock release before the coupon release), so the two cannot deadlock on a coupon. Orders depends on Promotions' `CouponRedemptions` (cancel) and Promotions on Orders' `PastOrders`: a contract-level cycle like Orders and Shipping, allowed because neither reaches the other's internals.

**Using `StockLedger` from a caller's transaction.** Each write opens its own transaction, which inside the caller's becomes a savepoint: an `OUT_OF_STOCK` undoes only the ledger's part and the caller decides what else to roll back. The ledger retries deadlocks only when it owns the outermost transaction; place-order must wrap its unit in `DB::transaction($fn, 3)` so a deadlock retries the whole unit. Lock order is ascending variant id everywhere, which the concurrency tests show to be deadlock-free for opposite-order multi-line orders.

---

## 7. The three flows that must not go wrong

Sequence diagrams and state machines are in `docs/APP_FLOW.md` §6 to §10. In words:

**Place order (ADR-014).** One transaction. Reprice from Catalog, apply Promotions, resolve the delivery zone, reserve stock, write the order with frozen snapshots, the vendor order, the payment row and the coupon redemption. Then, after commit, dispatch `OrderPlaced`. COD orders start at `pending_confirmation`; online orders start at `pending_payment` and return a gateway redirect.

**Confirm payment (ADR-015).** Store the callback raw, acknowledge it, process it on the `payments` queue. Lock the payment row, ask the provider whether the transaction is real and for the right amount, then mark it paid and move the order to `confirmed`. A second identical callback finds the payment already paid and does nothing.

**Reserve and release stock (ADR-013).** A single conditional `UPDATE` reserves; zero affected rows means out of stock. A scheduled job releases unpaid online reservations after 15 minutes. Every change writes a ledger row.

Each of these needs a concurrency test (the suite runs on MySQL): two parallel buyers for the last unit, and two identical callbacks.

---

## 8. Cross-cutting concerns

**Authentication.** Two Sanctum guards (ADR-010). Customer tokens last 60 days, staff tokens 12 hours. `sanctum:prune-expired` runs daily.

**Authorization.** Staff permissions are `resource.action` strings defined in `Identity/Support/Permissions.php` and seeded idempotently. `super-admin` passes every check. Customers can only reach their own records: always query through the authenticated customer (`$request->user()->orders()`), never by id alone.

**Localization.** Entities store and return `name_en` and `name_bn`. `message` strings go through `__()`; Bangla translations for them are task FND-03.

**Caching.** Cache read-heavy reference data (locations, category tree, home sections) with explicit keys and forget those keys on write. Never `Cache::flush()`: the same Redis holds rate-limit counters.

**Queues.** `default`, `notifications`, `payments`, `couriers` on Redis. Jobs must be safe to run twice.

**Files.** Product and review images go to S3-compatible storage through Laravel's filesystem (task FND-09). Vendor documents go to a private bucket, served by signed URL only.

**Observability.** Every log line carries `request_id`. Error tracking (Sentry or equivalent) and Horizon for queues are tasks OPS-02 and FND-10.

**Scheduling.** `routes/console.php`. Today: token pruning and idempotency key pruning. Modules add reservation expiry, payment reconciliation and courier status polling.

---

## 9. Performance

No load test has been run yet (task OPS-06), so nothing here is a measured number. These are the design choices that decide performance for a store like this, in the order they matter.

**Where the load is.** Almost all traffic is browsing: home, category, search and product pages. Checkout is a small share of requests but the only part where a mistake costs money. So reads are made cheap by caching, and writes are kept short and correct.

| # | Measure | Where | Status |
|---|---|---|---|
| 1 | Serve catalogue pages from the Next.js cache and a CDN, revalidated on a timer or when a product changes. Most page views then never reach PHP. | Frontend (FE-04) | planned |
| 2 | Cache reference reads in the API: locations, category tree, home sections, settings. Explicit keys, forgotten on write. | Each module | done for Geo |
| 3 | Search goes through Laravel Scout (ADR-020): the `database` engine over one FULLTEXT-indexed `search_text` column now (a `LIKE` scan only on a miss); Meilisearch or Typesense later by configuration. Filters and facets stay SQL. | Catalog (CAT-07) | done (database engine) |
| 4 | No N+1 queries. Strict models throw on lazy loading in development and tests. | Platform | done |
| 5 | An index for every list filter and foreign key; check new list queries with `EXPLAIN`. | `DATABASE.md` §1 | rule |
| 6 | Short write transactions. Counters change with one conditional `UPDATE`, with no long row locks. | ADR-013 | designed |
| 7 | Nothing slow in a request: SMS, courier calls, emails, search indexing and PDF generation are queued. | ADR-019 | done for SMS |
| 8 | Redis for cache, rate limits and queues in production. The `database` driver is for development only. | FND-14 | planned |
| 9 | PHP OPcache on, `php artisan optimize` at deploy (config, route and event caches). | OPS-03 | planned |
| 10 | Images on object storage behind a CDN, resized once at upload (long edge capped, one thumbnail written next to each file). | FND-09, CAT-04 | resizing done; CDN planned |
| 11 | Stateless API servers behind a load balancer, so capacity is added by adding servers. | §11 | designed |

**Later, only if measurements call for it:** a MySQL read replica for reports and admin lists; Laravel Octane to keep the application in memory between requests; cursor pagination for very deep lists; a waiting room or a Redis stock gate in front of flash sales, where many buyers hit the same inventory row at once.

**What does not affect performance:** the choice between Actions and a repository layer (ADR-021). Both run the same SQL. Query count, indexes and caching decide speed.

**Read-heavy queries get their own class.** When a read is complex or hot (the product list with filters, the home page), put it in a query class under the module's `Queries/` folder that returns plain arrays or DTOs and owns its cache key. This gives a single place to optimise, which is the one real benefit a repository would have offered.

---

## 10. Testing strategy

| Layer | Tool | What |
|---|---|---|
| Unit | Pest | Pure logic: Money, discount maths, state transition tables, delivery fee rules, commission maths |
| Feature | Pest + `RefreshDatabase` | One file per endpoint group: success, validation failure, permission, business failure |
| Architecture | `ArchitectureTest` | The rules in §3 |
| Concurrency | Pest (MySQL), separate PHP processes started together (`tests/Support/stock-worker.php`, `Process::pool`) on committed fixtures | Last-stock race (built: `tests/Feature/Inventory/StockConcurrencyTest.php`); place-order races through the whole HTTP stack (built: `tests/Feature/Checkout/PlaceOrderConcurrencyTest.php` with `tests/Support/checkout-worker.php`: two buyers for the last unit, 10 buyers for 3 units, the same request twice with one key, a double tap with two keys); duplicate callbacks (PAY-04) |
| Contract | OpenAPI (FND-08) | The frontend and Flutter clients are generated from, or checked against, the spec |

`composer test` runs the whole suite on the `ecommerce_test` MySQL database (about three seconds today), so tests exercise the same engine as production. CI runs it on every pull request (task FND-01). The SRS §13.3 end-to-end scenarios are the acceptance list for the checkout, payment and shipping milestones.

---

## 11. Environments and deployment

Local development needs PHP, Composer and a local MySQL 8. No Docker and no Redis: cache, rate limits and queues use Laravel's `database` driver in development and switch to Redis in production by changing two environment variables. See `backend/README.md`.

Target production shape (task group OPS):

```
Nginx (TLS)
 ├─ Next.js (Node runtime)                 storefront + admin
 └─ PHP-FPM (Laravel API)                  stateless, scale horizontally
Queue workers (Horizon)                    separate process group, same image
Scheduler                                  one instance only
MySQL 8.4                                  primary, daily backup + binary logs for point-in-time recovery
Redis x2                                   cache (LRU eviction) and queues (noeviction)
S3-compatible object storage               images, invoices, vendor documents
```

**Deployment: proxies and rate limits.** Every visitor reaches Laravel from the Next.js server's address (server-side rendering and the `/api/proxy` route), so the API must be told who the visitor is, and only by someone it trusts.
- `TRUSTED_PROXIES` (API, `config/platform.php`, applied in `bootstrap/app.php`): comma-separated IPs/CIDRs allowed to set `X-Forwarded-For` and `X-Forwarded-Proto`. Default `127.0.0.1,::1` (Next on the same machine). Put the Next server's address (and any load balancer between) here in production. A forwarded header from any other address is ignored, so the limit falls back to the caller's own address.
- `/api/proxy` and `/api/session` compute the visitor's address from the incoming `X-Forwarded-For` (the entry the nearest trusted reverse proxy appended; `TRUSTED_PROXY_HOPS` on the Next side says how many proxies are in front, default 1) and send only that as `X-Forwarded-For`. A value the visitor typed is never forwarded.
- `INTERNAL_API_SECRET` (the SAME value in the API's and the Next server's environment, not `NEXT_PUBLIC_`): Next's server-side rendering calls without a user send it as `X-Internal-Secret` and are limited together as `ssr` (`RATE_LIMIT_SSR_PER_MINUTE`, default 6000), not as one visitor. Compared in constant time; wrong or absent means the normal guest limit. The proxy strips this header from browser requests. Empty on the API disables it.
- The `api` limiter keys signed-in customers and staff by user (`RATE_LIMIT_USER_PER_MINUTE`, 300) and everyone else by IP (`RATE_LIMIT_GUEST_PER_MINUTE`, 120). OTP, place-order, cart, support and lookup limits keep their own keys (phone, token or IP) and now see the real IP.
- Order item pictures are copied right after the order commits (a queued retry only if that fails), so they do not depend on a worker being up.

Environments: local, staging (provider sandboxes), production. Secrets come from the environment, never from the repository. `ADMIN_EMAIL` and `ADMIN_PASSWORD` create the first super admin on the first seed and should be removed afterwards.

---

## 12. Decisions still open

These belong to the business owner (SRS §18) and block specific tasks. They are tracked in `docs/CONTEXT.md` §6.

| Decision | Blocks |
|---|---|
| Payment provider contract (aggregator vs direct bKash/Nagad) | PAY-03 onward |
| First courier (Steadfast or Pathao) | SHP-04 onward |
| SMS provider | NTF-02 |
| VAT treatment | CHK-03 (tax lines are stored as zero until decided) |
| COD limit and when OTP confirmation is required | ORD-07 |
| Return window and refund timeline | RET-01 |
| Single or multiple warehouses at launch | INV-01 (schema supports many; seed one) |
| Search engine (ADR-020) | CAT-07 |
| Hosting region and provider | OPS-01 |
