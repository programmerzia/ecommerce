# Bangladesh E-Commerce & Marketplace Engineering Guide

Welcome to the **Bangladesh E-Commerce Platform** codebase. This project is an enterprise-grade, nationwide e-commerce solution architected for high conversion, rock-solid financial integrity, and a seamless transition from single-vendor launch to multi-vendor marketplace.

---

## 1. High-Level Architecture

The system consists of three client applications powered by a single centralized backend API:

```
[ Next.js 15 Customer Web ]   [ Flutter Android / iOS ]   [ Laravel Admin Portal ]
                    \                   |                   /
                     \                  |                  /
                      ▼                 ▼                 ▼
                       [ Laravel 12+ REST API Engine ]
                                        |
                 +----------------------+----------------------+
                 ▼                                             ▼
       [ MySQL 8.0 Primary DB ]                       [ Redis Cache / Queues ]
    (InnoDB, Strict DECIMAL(12,2))                  (Sessions, Rate Limits, Jobs)
```

- **Customer Web:** Next.js 15 (App Router, Server Components + Client interactivity, Tailwind CSS, TypeScript, Lucide Icons).
- **Backend API:** Laravel 12+, PHP 8.3+, Sanctum token authentication, Redis queues, FormRequest validation.
- **Mobile Applications:** Flutter cross-platform (Android & iOS).
- **Database:** MySQL 8.x with strict foreign keys, UTC storage, and `DECIMAL(12,2)` for all monetary transactions.

---

## 2. Project Directory Structure

```
ecommerce/
├── docs/                               # Comprehensive Technical Specifications
│   ├── E-Commerce.md                   # Upstream finalized SRS v2.0
│   ├── CONTEXT.md                      # Bangladesh market context & business goals
│   ├── PRD.md                          # Product Requirements Document
│   ├── APP_FLOW.md                     # Application flows & state machines
│   ├── ARD.md                          # Architecture Decision Records
│   └── VISUAL_GUIDE.md                 # Design system, color tokens & UX specs
├── frontend/                           # Next.js 15 Customer Web & Interactive Mockup
│   ├── src/
│   │   ├── app/                        # App router pages & layouts
│   │   │   ├── (storefront)/           # Public shopping pages (Home, Catalog, Product, Cart)
│   │   │   ├── (checkout)/             # Streamlined 2-step checkout flow
│   │   │   ├── (account)/              # Customer dashboard, orders, tracking, wishlist
│   │   │   └── (admin)/                # Full administrative portal & operations
│   │   ├── components/                 # Reusable UI & domain components
│   │   ├── data/                       # Bangladesh geographic data & mock seed data
│   │   ├── hooks/                      # Custom hooks (cart, auth, currency, locale)
│   │   ├── lib/                        # Utilities, formatters, api client abstraction
│   │   └── types/                      # TypeScript domain models & API contracts
│   ├── public/                         # Static assets, logos, payment badges
│   └── package.json
└── backend/                            # Laravel REST API (To be scaffolded upon mockup sign-off)
```

---

## 3. Engineering Core Tenets & Standards

1. **No "AI-Generated Slop" or Generic Templates:**
   - Real-world business focus with high information density, intentional whitespace (8pt grid), and authentic e-commerce affordances (e.g., sticky mobile cart buttons, clear stock indicators, genuine BDT currency formatting `৳1,450.00`).
   - Clean, human-designed aesthetics using `Plus Jakarta Sans` for Latin script and `Hind Siliguri` for Bengali.

2. **Bangladesh Market First:**
   - 3-tier geographic cascade: **Division $\rightarrow$ District $\rightarrow$ Upazila/Thana** required on all shipping forms.
   - Dynamic delivery fees: Inside Dhaka (`৳60`) vs Outside Dhaka (`৳120-150`).
   - Frictionless Guest Checkout with optional one-click account creation.
   - Mobile Financial Services (bKash, Nagad, Rocket) alongside Cash on Delivery (COD).

3. **Financial & Data Integrity:**
   - Never use floating point numbers for prices, discounts, delivery charges, or commissions. Always use integers (in poisha) or `DECIMAL(12,2)`.
   - Snapshots in Order Items: Never rely on live product prices for past orders. Every `order_items` record stores frozen `unit_price`, `purchase_cost`, `tax_amount`, and `discount_amount`.
   - Webhook Idempotency: All payment callbacks must be verified with gateway APIs and recorded with unique transaction IDs to prevent double credits.

4. **Bilingual Native Support:**
   - All user-facing strings support seamless toggling between **English (EN)** and **বাংলা (BN)**.

---

## 4. Development Workflow

### Frontend (Interactive Mockup & Next.js App)
```bash
cd frontend
npm install
npm run dev
# Server runs on http://localhost:3000
```

### Backend (Laravel - Scheduled for Phase 2)
```bash
cd backend
composer install
php artisan migrate --seed
php artisan serve
# API runs on http://localhost:8000
```
