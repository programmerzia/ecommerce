# Architecture Decision Records (ARD.md)

**Project:** Bangladesh E-Commerce & Marketplace Platform  
**Document Version:** 3.0  
**Architect:** Principal Solutions Engineer  
**Status:** Approved  

---

## Index of Architecture Decisions

- [ADR-001: Next.js 15 App Router & Tailwind CSS for Customer Web Frontend](#adr-001-nextjs-15-app-router--tailwind-css-for-customer-web-frontend)
- [ADR-002: Laravel 12+ RESTful API for Centralized Business Logic Engine](#adr-002-laravel-12-restful-api-for-centralized-business-logic-engine)
- [ADR-003: MySQL 8.0 with Strict Decimal Data Types for Financial Integrity](#adr-003-mysql-80-with-strict-decimal-data-types-for-financial-integrity)
- [ADR-004: Redis for Ephemeral Carts, Rate Limiting, and Asynchronous Queues](#adr-004-redis-for-ephemeral-carts-rate-limiting-and-asynchronous-queues)
- [ADR-005: 3-Tier Hierarchical Geographic Normalization for Bangladesh Logistics](#adr-005-3-tier-hierarchical-geographic-normalization-for-bangladesh-logistics)
- [ADR-006: Dual-Phase Single-to-Multi-Vendor Schema Architecture](#adr-006-dual-phase-single-to-multi-vendor-schema-architecture)
- [ADR-007: Idempotent Payment Webhooks & Two-Phase Verification](#adr-007-idempotent-payment-webhooks--two-phase-verification)

**Backend architecture (added 2026-11-26)**

| ADR | Decision | Changes |
|---|---|---|
| ADR-008 | Modular monolith with enforced module boundaries | new |
| ADR-009 | Carts live in MySQL; Redis is cache, rate limits and queues only | amends ADR-004 |
| ADR-010 | Customers and staff are separate populations; customers sign in by phone OTP | amends SRS §7.2-A, §8.3 |
| ADR-011 | Money is DECIMAL in MySQL and integer poisha in PHP and on the wire | amends ADR-003 |
| ADR-012 | Four state machines instead of one 12-value order status | amends PRD-ORD-01 |
| ADR-013 | Inventory: reserve at order placement, deduct at dispatch | resolves PRD-PAY-02 vs SRS §8.3 |
| ADR-014 | Checkout is server-authoritative and place-order is idempotent | new |
| ADR-015 | Payments: driver contract, attempts, callback inbox, reconciliation sweep | amends ADR-007 |
| ADR-016 | A seeded "house" vendor replaces the nullable `vendor_id` | amends ADR-006 |
| ADR-017 | The admin UI stays in Next.js; Laravel is API-only | owner decision |
| ADR-018 | API conventions: envelope, error codes, public ids, bilingual fields | amends SRS §8.2 |
| ADR-019 | External integrations go through driver contracts, queues and after-commit events | new |
| ADR-020 | Product search sits behind Laravel Scout | accepted (2026-11-27, `database` engine first) |
| ADR-021 | One layering for every feature; no repository pattern | new |

Status key: **Accepted (owner)** was decided by the business owner. **Accepted (architect)** was decided by the architect on 2026-11-26 and stands unless the owner vetoes it; the foundation code already follows it. **Proposed** needs a decision before the work it affects starts.

---

## ADR-001: Next.js 15 App Router & Tailwind CSS for Customer Web Frontend

### Context
The customer-facing web application requires sub-2-second page loads, SEO-friendly server-side rendering for product catalog discoverability on Google, and an app-like interactive feel for cart and checkout on cellular mobile networks across Bangladesh.

### Decision
We select **Next.js 15** (App Router, React Server Components + Client interactivity, TypeScript) paired with **Tailwind CSS** and **Lucide Icons**.

### Consequences & Trade-offs
- **Positives:** 
  - Dynamic OpenGraph and JSON-LD structured metadata generated server-side for maximum e-commerce SEO.
  - Streaming SSR with React Suspense delivers fast First Contentful Paint (FCP) on slow 3G/4G connections.
  - Highly optimized image delivery via `next/image` with automatic WebP conversion and responsive source sets.
- **Negatives:** Requires Node.js hosting runtime (Nginx reverse proxy or containerized Node environment).

---

## ADR-002: Laravel 12+ RESTful API for Centralized Business Logic Engine

### Context
The platform powers three distinct frontends: Next.js Web, Flutter Android, Flutter iOS, plus an administrative suite. Duplicating pricing, tax, stock reservation, and courier calculation logic across clients is an unacceptable security and operational risk.

### Decision
We centralize all business logic within a **Laravel 12+ RESTful API**. Authentication is managed via **Laravel Sanctum**. Clients access resources exclusively through versioned JSON endpoints (`/api/v1/`).

### Consequences & Trade-offs
- **Positives:**
  - Strict centralized enforcement of stock reservation, price calculation, and fraud prevention.
  - Mature queuing architecture (database/Redis queues) for sending transactional SMS and processing courier webhooks asynchronously.
  - Robust database migration and seeding ecosystem.
- **Negatives:** Requires clean API versioning and comprehensive contract documentation to ensure backward compatibility for mobile apps.

---

## ADR-003: MySQL 8.0 with Strict Decimal Data Types for Financial Integrity

> **Extended by ADR-011:** money is integer poisha in PHP and in JSON. **ADR-013** replaces `lockForUpdate()` for stock with conditional updates.

### Context
E-commerce platforms handle monetary calculations involving unit prices, item discounts, tiered coupons, shipping fees, VAT, courier COD commissions, and vendor settlements. Floating-point arithmetic introduces severe cumulative rounding errors.

### Decision
We standardize on **MySQL 8.0 (InnoDB)** with:
1. `DECIMAL(12,2)` for all monetary columns (`price`, `subtotal`, `delivery_charge`, `discount_amount`, `tax_amount`, `grand_total`).
2. Foreign key constraints with `ON DELETE RESTRICT` on all financial, order, and stock movement tables.
3. Explicit database transactions (`DB::transaction`) with row-level pessimistic locking (`lockForUpdate()`) during stock deduction and payment verification.

### Consequences & Trade-offs
- **Positives:** Absolute zero rounding discrepancy across audit statements, payment gateway receipts, and courier remittances.
- **Negatives:** Requires disciplined engineering practice to ensure developers do not cast values to native PHP/JS floats before arithmetic operations.

---

## ADR-004: Redis for Ephemeral Carts, Rate Limiting, and Asynchronous Queues

> **Amended by ADR-009:** carts are stored in MySQL, not Redis. Rate limiting and queues on Redis stand.

### Context
High-traffic promotional events (Flash Sales, Eid Campaigns) create sudden surges in cart updates, OTP verification requests, and database queries. Storing transient shopping sessions directly in MySQL degrades primary database performance.

### Decision
We implement **Redis 7.x** for:
1. Ephemeral guest cart storage and session tokens with 30-day sliding TTL.
2. API rate-limiting on sensitive endpoints (e.g., max 3 OTP requests / 15 mins per IP & phone).
3. Queue worker backend for background tasks (sending SMS, dispatching courier booking APIs, generating PDF invoices).

---

## ADR-005: 3-Tier Hierarchical Geographic Normalization for Bangladesh Logistics

### Context
Bangladeshi courier partners (Pathao, Steadfast, REDX) rely on standardized administrative divisions: Division, District, and Upazila/Thana. Free-text address fields result in courier parcel delivery errors, incorrect zone fee calculations, and high return rates.

### Decision
We create normalized tables: `divisions`, `districts`, `upazilas`, and `delivery_zones`. The frontend implements a cascading selector where selecting a Division filters Districts, and selecting a District filters Upazilas and automatically calculates the shipping fee (Inside Dhaka: ৳60, Outside Dhaka: ৳120).

---

## ADR-006: Dual-Phase Single-to-Multi-Vendor Schema Architecture

> **Amended by ADR-016:** `vendor_id` is NOT NULL and points at a seeded house vendor instead of being NULL.

### Context
The platform launches as a first-party single vendor. However, rebuilding the database schema when onboarding third-party sellers in Phase 2 causes catastrophic downtime and complex data migrations.

### Decision
The core database tables (`products`, `orders`, `inventories`) include vendor-ready relationships from Day 1:
- `products.vendor_id` is nullable (defaults to `NULL` for store-owned products).
- `orders` (parent order) connects to `vendor_orders` (sub-orders). In single-vendor mode, a 1:1 parent-to-sub-order mapping operates behind the scenes.
- When multi-vendor is enabled, the order splitter divides items across `vendor_orders` without changing the customer checkout experience.

---

## ADR-007: Idempotent Payment Webhooks & Two-Phase Verification

> **Extended by ADR-015:** payment attempts, a callback inbox, a reconciliation sweep and the late-payment rule.

### Context
Payment gateways (bKash, Nagad, SSLCommerz) often deliver duplicate webhook events due to network retries, or malicious clients may attempt to forge payment callbacks.

### Decision
1. **Two-Phase Verification:** A webhook is never trusted blindly. Upon receipt, the Laravel backend independently queries the payment provider's server-to-server query API to verify transaction authenticity, currency (BDT), and exact amount.
2. **Idempotency Keying:** Webhook events are keyed against `payment_transactions.gateway_reference`. Duplicate callbacks for already processed transactions immediately return HTTP 200 without re-executing inventory or order status transitions.

---

## ADR-008: Modular Monolith with Enforced Module Boundaries

**Status:** Accepted (architect)

### Context
The SRS lists about fifteen functional areas and around seventy tables. Several developers will build them in parallel after the foundation is handed over. Microservices would add network failure modes and distributed transactions to a checkout that must be a single database transaction. An unstructured Laravel app (`app/Models`, `app/Http/Controllers`) would let every feature reach into every table, and the marketplace split would then touch everything.

### Decision
One Laravel application, one MySQL database, split into modules under `backend/app/Modules/<Name>/`. Each module owns its tables, routes, models and business rules. Shared technical code lives in `backend/app/Platform/`.

1. A module may import another module only from its `Contracts/` or `Events/` namespace.
2. `Platform` never imports a module.
3. Only the owning module writes to its tables. Other modules call a contract.
4. Foreign keys across modules are allowed and expected: it is one database.

`tests/Feature/Platform/ArchitectureTest.php` fails the build when rules 1 and 2 are broken.

### Consequences
- **Positive:** Checkout stays one ACID transaction. Developers can own modules without merge conflicts. A module can be extracted later because its dependencies are already explicit.
- **Negative:** A small amount of ceremony (a contract and a binding) when one module needs another.

---

## ADR-009: Carts Live in MySQL; Redis Is Cache, Rate Limits and Queues Only

**Status:** Accepted (architect). **Amends ADR-004**, whose first use (ephemeral guest carts in Redis) is withdrawn. Its second and third uses stand.

### Context
ADR-004 stores guest carts in Redis with a 30-day TTL. The SRS (§7.2-E) lists `carts` and `cart_items` tables. Both cannot be true. A cart in a cache disappears when Redis evicts or restarts, cannot be joined to products for price and stock validation, and cannot feed abandoned-cart recovery or merge-on-login.

### Decision
Carts and cart items are MySQL tables owned by the Cart module. A guest cart is identified by an opaque token the client keeps (`X-Guest-Token`); only its SHA-256 hash is stored. Redis holds the application cache, rate-limit counters and queues.

**Development needs no Redis** (owner direction, 2026-11-26: MySQL only, no Docker for now). `CACHE_STORE` and `QUEUE_CONNECTION` are `database` locally; staging and production switch both to `redis` by environment variable, with no code change (task FND-14).

In production the queue Redis runs with `maxmemory-policy noeviction` and the cache Redis with an LRU policy. They are separate instances or at least separate databases with separate memory limits, because a cache that evicts must never evict a queued job.

### Consequences
- **Positive:** Carts survive restarts, are queryable, and merge cleanly at login.
- **Negative:** Cart writes hit MySQL. At this scale that is a few indexed row writes per action.

---

## ADR-010: Customers and Staff Are Separate; Customers Sign In by Phone OTP

**Status:** Accepted (architect). **Deviates from SRS §7.2-A** (one `users` table) and **§8.3** (`/auth/register`, `/auth/login`, `/auth/refresh`, password recovery).

### Context
Shoppers and back-office users have nothing in common: different identifiers (phone vs email), different credentials, different session lengths, different risk. A single `users` table means every customer query must remember to exclude staff, and a bug in a role check exposes the admin API to two million customer accounts. The approved storefront (commit `83a4ca8c`) already implements phone-number-only OTP login.

### Decision
1. Two tables, `customers` and `staff`, and two Sanctum guards, `customer` and `staff`. A token issued to one population cannot authenticate against the other guard.
2. Customers sign in with phone + SMS OTP. The first successful verification creates the account. There is no registration endpoint and no customer password. The `customers.password` column exists but is unused, so password login can be added without a migration.
3. Staff sign in with email + password, are rate limited, and hold roles and permissions through `spatie/laravel-permission` under the `staff` guard. Two-factor authentication is task FND-06.
4. Tokens are opaque Sanctum tokens: 60 days for customers, 12 hours for staff, revoked on logout. There is no refresh endpoint; an expired token returns `401 UNAUTHENTICATED` and the client signs in again.
5. Guests are first class. Guest checkout creates an order with no `customer_id`. If the phone later signs in, orders with that verified phone are attached to the account (task ORD-09).

### Consequences
- **Positive:** A clean security boundary. No password resets or credential-stuffing surface for customers.
- **Negative:** Every customer login costs one SMS. OTP sends are rate limited per phone and per IP (`config/platform.php`).

---

## ADR-011: Money Is DECIMAL in MySQL and Integer Poisha in PHP and on the Wire

**Status:** Accepted (architect). **Extends ADR-003.**

### Context
ADR-003 fixes the column type but warns that developers may still cast to floats. The SRS response example shows `"price": 15000.00`, a JSON float. The storefront mockup holds prices as JS numbers and multiplies them.

### Decision
1. Columns are `DECIMAL(12,2)`.
2. In PHP, money is only ever an `App\Platform\Money\Money` value object holding integer poisha. Models cast money columns with `MoneyCast`, which refuses anything that is not a `Money`.
3. In JSON, money is always `{ "amount": 145000, "currency": "BDT" }` where `amount` is integer poisha. Requests send integer poisha too.
4. Percentages are integers in basis points (10% = 1000).

`ArchitectureTest` fails the build if a migration declares a `float` or `double` column.

### Consequences
- **Positive:** No rounding drift between PHP, MySQL, JavaScript and Dart.
- **Negative:** Clients divide by 100 for display. `frontend/src/lib/api/money.ts` does this.

---

## ADR-012: Four State Machines Instead of One Order Status

**Status:** Accepted (architect). **Amends PRD-ORD-01 and SRS §7.2.**

### Context
The 12-value order status mixes four independent things: whether the order is alive, whether it is paid, where the parcel is, and whether something is coming back. It cannot express a paid order whose delivery failed, or an order where one of three items was returned. APP_FLOW §2 already needed two states (`DeliveryFailed`, `ReturnedToMerchant`) that the list does not contain.

### Decision
Four separate status columns, each with its own transition table enforced in code:

| Machine | Stored on | States |
|---|---|---|
| Order | `orders.status` | `pending_payment`, `pending_confirmation`, `confirmed`, `processing`, `completed`, `cancelled` |
| Payment | `payments.status` | `pending`, `initiated`, `processing`, `paid`, `failed`, `cancelled`, `partially_refunded`, `refunded` |
| Shipment | `shipments.status` | `pending`, `pickup_requested`, `picked_up`, `in_transit`, `out_for_delivery`, `delivered`, `delivery_failed`, `returned_to_merchant`, `cancelled` |
| Return | `returns.status` | `requested`, `approved`, `rejected`, `pickup_arranged`, `received`, `refunded`, `closed` |

The 12 customer-facing labels the storefront shows are **derived** by one function (`OrderDisplayStatus`) and returned by the API as `display_status`. Every transition writes a history row with actor, timestamp and note. Diagrams: APP_FLOW §7.

### Consequences
- **Positive:** Partial returns, failed deliveries and refunds are all representable. The storefront stepper does not change.
- **Negative:** Admin filters work on four fields. The admin order list should filter by `display_status` first.

---

## ADR-013: Inventory Reserves at Placement and Deducts at Dispatch

**Status:** Accepted (architect). Resolves a conflict: PRD-PAY-02 deducts COD stock at placement, SRS §8.3 reserves it at confirmation.

### Decision
1. Stock per variant per location has two counters: `on_hand` and `reserved`. Available to sell is `on_hand - reserved`.
2. Placing any order reserves stock immediately. Online-payment reservations expire after 15 minutes if unpaid. COD reservations do not expire; they are released on cancellation.
3. Stock is deducted (`on_hand` and `reserved` both decrease) when the shipment is handed to the courier.
4. Reservation is one conditional statement, which cannot oversell and needs no long lock:
   `UPDATE inventories SET reserved = reserved + :q WHERE id = :id AND on_hand - reserved >= :q`
   Zero affected rows means out of stock. Multi-line orders reserve in ascending variant id order to avoid deadlocks.
5. Every change to either counter writes an append-only `stock_movements` row in the same transaction.
6. A scheduled job releases expired reservations every minute.

### Consequences
- **Positive:** Two customers cannot buy the last unit. The stock a customer sees is the stock they can buy.
- **Negative:** Unconfirmed COD orders hold stock. The fake-order check at confirmation (task ORD-07) and an admin "stale COD orders" queue limit the exposure.

---

## ADR-014: Checkout Is Server-Authoritative and Place-Order Is Idempotent

**Status:** Accepted (architect)

### Context
The mockup computes totals, validates coupons and assigns order status in the browser. None of that can be trusted from a client. Mobile networks in Bangladesh drop responses, so clients retry, and a retried place-order must not create a second order.

### Decision
1. The client sends identifiers and quantities only: variant ids, quantities, address, upazila id, payment method, coupon code. It never sends a price or a total.
2. `POST /checkout/calculate` returns the authoritative quote. `POST /checkout/place-order` recomputes it from scratch and rejects the request with `CHECKOUT_TOTAL_CHANGED` if the total differs from the `expected_total` the client displayed.
3. Place-order requires an `Idempotency-Key` header (`idempotent` middleware). A retry returns the original response.
4. Place-order is one database transaction: reprice, validate the coupon and lock its usage count, reserve stock, write the order with frozen item, address and price snapshots, write the vendor sub-order, the payment row and the coupon redemption.
5. Side effects (SMS, courier calls, search indexing) are dispatched after commit, never inside the transaction.

---

## ADR-015: Payments Use a Driver Contract, Attempts, a Callback Inbox and a Reconciliation Sweep

**Status:** Accepted (architect). **Extends ADR-007.**

### Context
ADR-007 covers verified, deduplicated webhooks. It does not cover: retrying a failed payment on the same order, a callback that never arrives, a payment that succeeds after its stock reservation expired, or gateways that are not webhook-shaped (bKash direct checkout is create, redirect, then a server-side execute call).

### Decision
1. One `PaymentGateway` contract per provider with `initiate`, `handleReturn`, `handleCallback`, `query` and `refund`. Cash on Delivery is a driver.
2. An order has one `payments` row per payment and one `payment_attempts` row per try. Retrying creates a new attempt, never a new order.
3. Every inbound callback is stored raw in `payment_callback_events` with a unique `(provider, event_key)` before anything else happens, then processed on a queue. A duplicate insert is acknowledged with HTTP 200 and ignored.
4. A callback is a hint. Payment is marked `paid` only after the driver's `query` call confirms the transaction id, amount and currency with the provider.
5. A scheduled sweep queries the provider for every attempt stuck in `initiated` or `processing` for more than five minutes.
6. Late success: if payment is confirmed after the reservation expired, the system tries to reserve again. If stock is gone, it refunds automatically and cancels the order.
7. Launch provider recommendation: an aggregator (SSLCommerz) first, because one merchant contract covers cards, bKash and Nagad and satisfies AC-010. Direct bKash is added as a second driver. **The contract choice is the owner's** (SRS §18).

---

## ADR-016: A Seeded "House" Vendor Replaces the Nullable vendor_id

**Status:** Accepted (architect). **Amends ADR-006**, which uses `vendor_id = NULL` for store-owned products.

### Decision
`vendors` contains one seeded row, the platform itself (`is_house = true`). `products.vendor_id` and `vendor_orders.vendor_id` are NOT NULL. Every order has at least one `vendor_orders` row from day one, and shipments attach to the vendor order, not to the parent order.

### Consequences
- **Positive:** No `IS NULL` branches in queries, policies or reports. Turning the marketplace on means inserting vendor rows; the order, fulfilment and settlement paths are the ones already in production.
- **Negative:** One extra row per order in single-vendor mode.

---

## ADR-017: The Admin UI Stays in Next.js; Laravel Is API-Only

**Status:** Accepted (owner, 2026-11-26). Resolves SRS §11 ("Laravel Blade or React-based admin interface").

### Decision
The existing Next.js admin (`frontend/src/app/admin`) is kept and wired to `/api/v1/admin/*`. Laravel renders no HTML. There is no Blade, no Filament and no session-based web guard. Admin routes are protected by `auth:staff` plus a permission per route. The admin UI hides what the signed-in staff member cannot do, using the `permissions` array from `/admin/auth/me`; the API enforces every check regardless.

---

## ADR-018: API Conventions

**Status:** Accepted (architect). **Extends SRS §8.2.**

1. **Envelope.** The SRS envelope, plus a stable machine-readable `code` on every error. Clients branch on `code`, never on `message`.
2. **Identifiers.** Customer-owned records (customers, orders, payments, returns) are addressed by a ULID `public_id`. Auto-increment ids never appear in a URL or payload for those records. Catalogue and reference records use slugs or numeric ids.
3. **Languages.** Entities carry both `name_en` and `name_bn` (and `description_en` / `description_bn`) as columns and in JSON, so the client toggles language without refetching. This replaces the `*_translations` tables in SRS §7.2-C: the language set is fixed at two. `Accept-Language` selects the language of `message` only.
4. **Versioning.** `/api/v1`. Additive changes are free. Removing or renaming a field needs `/api/v2`, because shipped mobile apps cannot be updated on demand.
5. **Time.** ISO 8601 in UTC. Clients convert to Asia/Dhaka.
6. **Contract first.** `docs/API_CONTRACT.md` is updated in the same pull request as the endpoint. An OpenAPI document generated from the code is task FND-08.

---

## ADR-019: Integrations Go Through Driver Contracts, Queues and After-Commit Events

**Status:** Accepted (architect)

### Decision
1. Each kind of external system has one contract and one driver class per provider: `PaymentGateway`, `CourierGateway`, `SmsGateway`. Business code depends on the contract. `SmsGateway` with a `log` driver ships in the foundation.
2. No request thread calls a third party except payment initiation, which the customer is waiting on. Everything else is a queued job with retries and backoff.
3. Modules announce facts with domain events (`OrderPlaced`, `PaymentConfirmed`, `ShipmentDelivered`). Listeners that have side effects are queued and dispatched after the transaction commits.
4. Inbound webhooks (payments, couriers) are stored raw in an inbox table with a unique key, acknowledged, then processed asynchronously.
5. Queues: `default`, `notifications`, `payments`, `couriers`. Payment and courier work never waits behind a burst of SMS.

---

## ADR-020: Product Search Sits Behind Laravel Scout

**Status:** Accepted (2026-11-27). Started on Scout's `database` engine; Meilisearch or Typesense can replace it later by configuration (see the decision note below). Originally proposed 2026-11-26.

### Context
PRD-PROD-03 asks for instant, typo-tolerant search over Bangla and English names and SKUs. MySQL full-text search does not tokenize Bangla well and has no typo tolerance.

### Proposal
Index products through Laravel Scout so the engine is a configuration choice. Start with Meilisearch (one small container, strong typo tolerance, works with Bangla). If the owner prefers no extra service at launch, Scout's database driver is the fallback and typo tolerance is deferred.

### Decision note (2026-11-27, CAT-07)
The roadmap's solo build order chose no extra service at launch, so the proposal's fallback is what was built: **Laravel Scout 11 with the built-in `database` engine** (`SCOUT_DRIVER=database`, the default). Typo tolerance is deferred, as the proposal allowed.

- The database engine searches columns of the model's own table only, so `products.search_text` (names in both languages, brand, categories, SKUs) is maintained by the product write path (`ProductWriter`) and, after a brand or category rename, by a queued job. It carries a MySQL FULLTEXT index.
- Tokenisation was measured, not assumed. The **ngram** parser was rejected: it tokenises "sam" into `sa`+`am`, and `am` is an InnoDB stop word, so the query "sam" returned nothing (a Bangla query worked). The **default parser** in boolean mode with a prefix per word (`+sam*`) finds English, Bangla, prefixes of both, and hyphenated SKUs (as a phrase). Its two gaps (tokens under 3 characters such as "tv", and stop words) are covered by a `LIKE %word%` retry that only runs when the full-text query finds nothing.
- All Scout code is in `Catalog\Support\ProductSearch`; `ProductListing` and the suggest endpoint only receive product ids. Switching engine is configuration plus `php artisan catalog:search-reindex` (see `docs/API_CONTRACT.md` §5.12 and `docs/ARCHITECTURE.md` §9).

---

## ADR-021: One Layering for Every Feature; No Repository Pattern

**Status:** Accepted (architect)

### Context
Junior and mid-level developers will build most modules. They need one obvious place for each kind of code. The common Laravel alternatives are fat controllers, service classes that grow without limit, or a repository layer in front of Eloquent.

### Decision
Every endpoint is built from the same six pieces:

`Route -> FormRequest -> Controller -> Action -> Model -> Resource`

1. **FormRequest** validates input and checks the permission.
2. **Controller** is a pass-through: validated input in, one Action call, a Resource in the envelope out.
3. **Action** is one class per use case with a single `handle()` method. It owns the transaction, the business rules and the audit row.
4. **Model** is Eloquent: fillable, casts, relationships, query scopes.
5. **Resource** is the only definition of the JSON shape.
6. **No repository classes.** Actions use Eloquent directly. Shared queries are model scopes. Isolation between modules comes from `Contracts` interfaces (ADR-008), not from wrapping every table.

`php artisan make:module-crud <Module> <Model>` generates all six pieces plus tests, so the pattern is copied rather than remembered.

### Why no repositories
- Eloquent is already a data-access abstraction. A repository over it mostly forwards calls, and doubles the files a junior must write and keep in sync.
- The database will not be swapped: MySQL is fixed, and the correctness of stock and payments depends on MySQL behaviour (conditional updates, row locks, transactions) that a generic repository interface would hide.
- Tests run against a real MySQL database, so there is nothing to mock at the data layer.
- The one boundary worth abstracting, between modules, already has an interface.

### Consequences
- **Positive:** Fewer files, one pattern, generated by a command. Business rules are easy to find: they are always in `Actions/`.
- **Negative:** Actions are coupled to Eloquent. Accepted: this is a Laravel application for its whole life.
