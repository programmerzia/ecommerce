# Bangladesh E-Commerce & Marketplace Engineering Guide

An e-commerce platform for Bangladesh that launches as a single-vendor store and is built to become a multi-vendor marketplace. This file is the entry point for anyone (person or AI agent) working in the repository.

**State of the project (2026-11-26):** the Next.js storefront and admin are complete as an interactive mockup on mock data. The Laravel backend foundation is built and tested. Catalog, inventory, cart, checkout (quote and place-order, COD), the order core (tables, lifecycle, display status) and COD payments are built; the order endpoints, online payments, shipping and the rest are designed in `docs/` and listed as tasks in `docs/tasks/`.

---

## 1. Architecture

```
[ Next.js storefront ]   [ Next.js admin ]   [ Flutter Android / iOS (later) ]
            \                   |                   /
             \     HTTPS JSON, Bearer tokens, /api/v1
              v                 v                 v
                 [ Laravel 13 REST API - backend/ ]
                 Platform kernel + Modules (modular monolith)
                        |                    |
              [ MySQL 8 ]         [ Redis - production only ]
           all business data     cache, rate limits, queues
                                 (development uses the database driver)
```

- **Customer web and admin:** one Next.js 15 app in `frontend/` (App Router, TypeScript, Tailwind). It is kept as built; Laravel renders no HTML (ADR-017).
- **Backend:** Laravel 13, PHP 8.3+, Sanctum tokens, Pest. API-only.
- **Mobile:** Flutter, later, on the same API.

---

## 2. Where things are

```
ecommerce/
├── CLAUDE.md                      this file
├── docs/
│   ├── E-Commerce.md              SRS v2.0: the business requirements (upstream, do not edit)
│   ├── CONTEXT.md                 market context, business rules, glossary, open business decisions
│   ├── PRD.md                     product requirements by module
│   ├── ARD.md                     architecture decision records, ADR-001 to ADR-020
│   ├── ARCHITECTURE.md            how the backend is shaped, the rules, the module map
│   ├── DATABASE.md                every table: built and planned
│   ├── API_CONTRACT.md            envelope, error codes, endpoints: built and planned
│   ├── APP_FLOW.md                business flows, state machines, sequence diagrams
│   ├── DEVELOPER_GUIDE.md         run it, anatomy of a feature, how to build a module
│   ├── FRONTEND_INTEGRATION.md    switching the Next.js app from mock data to the API
│   ├── VISUAL_GUIDE.md            design system
│   ├── plans/ROADMAP.md           milestones, dependencies, gates, risks
│   └── tasks/                     task lists per milestone (stable ids such as CAT-03)
├── frontend/                      Next.js 15 storefront + admin
│   └── src/
│       ├── app/                   pages: storefront, checkout, account, admin
│       ├── components/  context/  data/ (mock)  types/
│       └── lib/api/               the API layer: the only code that calls fetch
└── backend/                       Laravel 13 API
    ├── CLAUDE.md                  backend rules in brief
    ├── app/Platform/              shared kernel: Money, envelope, idempotency, audit, SMS
    ├── app/Modules/               Geo, Identity (customers, staff management), Settings, Media, Catalog, Inventory, Cart, Promotions (coupons), Checkout, Orders (with the COD risk check and phone blocklist), Payments (COD, manual refunds), Returns, Shipping (manual courier only), Notifications (SMS), Cms (banners, home sections, pages) and Reporting (dashboard) are built; one folder per module
    ├── stubs/module-crud/         templates behind `make:module-crud`
    └── tests/
```

**Reading order for a new backend developer:** `docs/ARCHITECTURE.md`, `docs/DEVELOPER_GUIDE.md`, then the section of `docs/tasks/` you are picking up, with `docs/DATABASE.md` and `docs/API_CONTRACT.md` open as reference.

---

## 3. Rules that are not negotiable

1. **Money is never a float.** `DECIMAL(12,2)` in MySQL, the `Money` value object (integer poisha) in PHP, `{ "amount": 145000, "currency": "BDT" }` in JSON. The frontend formats it for display and does no arithmetic on prices.
2. **The server decides.** Prices, discounts, delivery charges, totals, stock and statuses are computed by the API. Clients send identifiers and quantities.
3. **Orders are snapshots.** `order_items` freeze `unit_price`, `purchase_cost`, `tax_amount`, `discount_amount`, names and SKU. A past order never reads a live product.
4. **Money-moving requests are idempotent.** Place-order, payment and refund endpoints require an `Idempotency-Key`. Payment callbacks are verified with the provider and processed once.
5. **Stock cannot be oversold.** Reserve with a conditional update at order placement; deduct at dispatch; every change writes a ledger row.
6. **One way to build a feature.** Route, FormRequest, thin Controller, Action, Model, Resource. No repository layer (ADR-021). Start from `make:module-crud`.
7. **Modules do not reach into each other.** Another module is used through its `Contracts` or `Events` only. A test enforces it.
8. **Bangladesh first.** Division, District, Upazila or Thana on every address. Three delivery zones. Guest checkout. Phone OTP sign-in. bKash, Nagad, cards and COD.
9. **Bilingual.** Every user-facing entity has `name_en` and `name_bn`. Every user-facing string supports English and Bangla.
10. **No generic template look.** The storefront follows `docs/VISUAL_GUIDE.md`: 8pt grid, `Plus Jakarta Sans` and `Hind Siliguri`, real commerce affordances, BDT formatting `৳1,450`.
11. **Docs move with code.** An endpoint, table or decision that changes is updated in `docs/` in the same pull request.

---

## 4. Development

### Backend

```bash
cd backend
sudo mysql < database/setup/create-databases.sql    # once; local MySQL 8, no Docker
cp .env.example .env && composer install && php artisan key:generate
php artisan migrate --seed
php artisan serve                    # http://localhost:8000/api/v1
composer test                        # runs on the ecommerce_test MySQL database
./vendor/bin/pint                    # format
php artisan make:module Catalog      # scaffold a module
php artisan make:module-crud Catalog Category   # generate a working CRUD slice with tests
```

Local sign-in: any Bangladeshi mobile number with OTP `123456`; admin `admin@example.com` / `change-me-now`.

### Frontend

```bash
cd frontend
npm install
npm run dev                          # http://localhost:3000
npm test
```

It runs on mock data until `NEXT_PUBLIC_API_URL` is set (see `frontend/.env.example`) and the relevant screens are switched over (tasks FE-01 onward).

---

## 5. Working agreements

- Pick tasks from `docs/tasks/`; keep their ids stable; tick them in the pull request that completes them.
- Branch from `main`, one task per pull request where practical. CI (task FND-01) must be green.
- A decision that contradicts an ADR needs a new ADR that supersedes it.
- Open business questions are listed in `docs/CONTEXT.md` §6. Do not invent the answer in code: read it from a setting with the documented default.
