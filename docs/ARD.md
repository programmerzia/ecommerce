# Architecture Decision Records (ARD.md)

**Project:** Bangladesh E-Commerce & Marketplace Platform  
**Document Version:** 2.0  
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

### Context
The platform launches as a first-party single vendor. However, rebuilding the database schema when onboarding third-party sellers in Phase 2 causes catastrophic downtime and complex data migrations.

### Decision
The core database tables (`products`, `orders`, `inventories`) include vendor-ready relationships from Day 1:
- `products.vendor_id` is nullable (defaults to `NULL` for store-owned products).
- `orders` (parent order) connects to `vendor_orders` (sub-orders). In single-vendor mode, a 1:1 parent-to-sub-order mapping operates behind the scenes.
- When multi-vendor is enabled, the order splitter divides items across `vendor_orders` without changing the customer checkout experience.

---

## ADR-007: Idempotent Payment Webhooks & Two-Phase Verification

### Context
Payment gateways (bKash, Nagad, SSLCommerz) often deliver duplicate webhook events due to network retries, or malicious clients may attempt to forge payment callbacks.

### Decision
1. **Two-Phase Verification:** A webhook is never trusted blindly. Upon receipt, the Laravel backend independently queries the payment provider's server-to-server query API to verify transaction authenticity, currency (BDT), and exact amount.
2. **Idempotency Keying:** Webhook events are keyed against `payment_transactions.gateway_reference`. Duplicate callbacks for already processed transactions immediately return HTTP 200 without re-executing inventory or order status transitions.
