# Technical Design Document: Bangladesh E-Commerce & Marketplace Platform

**Date:** 2026-11-23  
**Status:** In Review / Ready for Builder Check  
**Author:** Principal Solutions Engineer & Lead Architect  
**Project Path:** `/home/ziaur-rahman/WorkGround/Vivacom/ecommerce`  
**Reference Document:** `docs/E-Commerce.md` (SRS v2.0)  

---

## 1. Intent and The Why

The goal of this project is to build a nationwide, high-converting, enterprise-grade e-commerce platform specifically tailored to the nuances of the Bangladeshi market. 

Historically, e-commerce stores in Bangladesh suffer from:
1. **Severe customer distrust:** Low-quality template sites that look like fly-by-night operations, lack real customer reviews, and have opaque return policies.
2. **High COD Return-to-Origin (RTO):** High rates of bogus orders due to lack of verification, confusing address hierarchies, and poor logistics communication.
3. **Bloated, sluggish user interfaces:** Clunky multi-step checkouts that cause 65%+ cart abandonment on mobile cellular networks.

This platform solves these problems through an ultra-fast, modern, human-designed experience that handles Bangladesh-specific logistical cascades (Division $\rightarrow$ District $\rightarrow$ Upazila), local payment options (bKash, Nagad, Cards, COD), automated courier logistics (Pathao, Steadfast), and an architectural foundation ready for multi-vendor expansion.

---

## 2. Goals, Non-Goals, and Anti-Goals

### Goals
- **G1:** Deliver a fully interactive, production-foundation Next.js 15 web application covering both the complete customer shopping journey and administrative operations suite.
- **G2:** Provide a frictionless 2-step checkout with instant address calculation for Inside Dhaka (৳60) vs Outside Dhaka (৳120).
- **G3:** Support comprehensive customer workflows: Cart drawer, multi-variant products (color/size/SKU), instant search with filters, order tracking stepper, customer profile, and wishlist.
- **G4:** Support comprehensive administrative operations: KPI dashboard, order lifecycle processing, product variant manager, inventory movement tracker, courier booking, and coupon management.
- **G5:** Native bilingual support (English and বাংলা).
- **G6:** Complete documentation suite (`CLAUDE.md`, `CONTEXT.md`, `PRD.md`, `APP_FLOW.md`, `ARD.md`, `VISUAL_GUIDE.md`).

### Non-Goals
- **NG1:** Backend database migration to Laravel in this initial phase (as explicitly instructed: "backend in laravel will be done once mockup confirmed").
- **NG2:** Real merchant financial credential transactions in mock phase (bKash/Nagad/SSLCommerz payments will run in high-fidelity sandbox/simulation mode).
- **NG3:** Direct Flutter mobile app build in this initial frontend mockup step (mobile apps will share the same Laravel REST API in Phase 5).

### Anti-Goals (What We Must Avoid)
- **AG1 (No AI-Generated Slop):** No meaningless neon purple gradients, no floating geometric blobs, no generic template placeholders. Everything must look, feel, and function like an authentic, high-caliber commercial brand.
- **AG2 (No Throwaway Spaghetti Code):** The interactive frontend mockup must NOT be built as disposable HTML or fragmented static pages. It is structured directly in Next.js 15 App Router with clean TypeScript domain types, modular components, and mock state stores so it translates 1:1 into the production customer web app.
- **AG3 (No Floating-Point Math):** All financial calculations must be handled with strict two-decimal precision.

---

## 3. Constraints

- **Language & Runtime:** Next.js 15, React 19, TypeScript 5+, Tailwind CSS 3.4+, Node.js v22.
- **Localization:** Dual English and Bengali (Bangla) support with `Hind Siliguri` font pairing.
- **Monetary Unit:** Bangladeshi Taka (BDT, ৳) with formatting `৳ 1,450.00`.
- **Target Backend:** Laravel 12 REST API (scheduled for implementation once the mockup is confirmed).

---

## 4. Approaches Considered & Selected

### Approach 1: Production-Foundation Next.js 15 App Router + Tailwind CSS *(Selected by User)*
- **Rationale:** Aligns with SRS Section 1.3 & 9.1. Components written now (Cart, PDP, Address cascader, Checkout, Tracking, Admin tables) are preserved without rewriting. High performance, SEO-ready, and mobile-first.

### Approach 2: Vite + React SPA Mockup *(Rejected)*
- **Rationale:** While fast to scaffold, migrating from React Router to Next.js App Router for production SEO, SSR metadata, and image optimization would cause unnecessary tech debt and rework.

### Approach 3: Static Multi-Page HTML/Tailwind Templates *(Rejected)*
- **Rationale:** Fails to accurately simulate complex state interactions (variant matrix switching, cart drawer sync, tiered address cascading, admin order fulfillment transitions).

---

## 5. Architectural & Component Design

### 5.1 Directory & Module Layout
```
frontend/
├── src/
│   ├── app/
│   │   ├── layout.tsx                  # Global layout with font injection & providers
│   │   ├── page.tsx                    # Public Homepage
│   │   ├── products/
│   │   │   ├── page.tsx                # Catalog & Search / Faceted Filters
│   │   │   └── [slug]/page.tsx         # Product Details Page with Variants
│   │   ├── cart/page.tsx               # Dedicated Cart Page (plus Drawer)
│   │   ├── checkout/page.tsx           # Streamlined 2-Step Checkout
│   │   ├── order-success/[id]/page.tsx # Order Placed & Invoice Preview
│   │   ├── track-order/page.tsx        # Live Order Tracking Stepper
│   │   ├── account/
│   │   │   ├── page.tsx                # Customer Profile & Dashboard
│   │   │   ├── orders/page.tsx         # Order History & Reorder
│   │   │   └── wishlist/page.tsx       # Saved Wishlist
│   │   └── admin/
│   │       ├── layout.tsx              # Admin Shell with Sidebar & Topbar
│   │       ├── page.tsx                # Operations KPI Dashboard
│   │       ├── orders/page.tsx         # Order Pipeline & Status Workflow
│   │       ├── products/page.tsx       # Product & Variant Management
│   │       ├── inventory/page.tsx      # Stock Movement & Thresholds
│   │       ├── couriers/page.tsx       # Courier Booking & COD Reconciliation
│   │       └── coupons/page.tsx        # Promotional Campaign & Coupon Engine
│   ├── components/
│   │   ├── layout/                     # Header, Sticky Search, MegaMenu, Footer
│   │   ├── commerce/                   # ProductCard, VariantPicker, CartDrawer, PriceDisplay
│   │   ├── checkout/                   # AddressCascader, PaymentMethodSelector, SummarySidebar
│   │   ├── tracking/                   # OrderProgressStepper, ConsignmentCard
│   │   ├── admin/                      # MetricCard, OrderStatusBadge, CourierModal, ProductModal
│   │   └── ui/                         # Modal, Drawer, Tabs, Button, Input, Dropdown
│   ├── context/                        # CartContext, LocaleContext, AuthContext, OrderContext
│   ├── data/                           # Bangladesh Divisions/Districts/Upazilas, Mock Products
│   ├── types/                          # Product, Variant, Order, Customer, Courier, Coupon
│   └── lib/                            # Currency formatter, Date formatter, Storage utils
```

### 5.2 Key Interactivity & State Handlers
1. **Interactive Cart & Drawer:** Global React Context backed by persistent storage simulating guest cart token and real-time stock deduction.
2. **Bangladesh Address Cascader:** Real geographic dataset mapping 8 Divisions to 64 Districts to 495+ Upazilas with automatic shipping fee computation (`Inside Dhaka: ৳60`, `Outside Dhaka: ৳120`).
3. **Simulated Payment Gateways:** Interactive sandbox flows for **bKash** (direct OTP simulator), **Nagad**, **Debit/Credit Card**, and **Cash on Delivery (COD)**.
4. **Order Status Workflow in Admin vs Customer:** 
   - **Customer View:** High-level 5-milestone visual stepper (`Order Placed` $\rightarrow$ `Confirmed` $\rightarrow$ `Processing` $\rightarrow$ `Shipped` $\rightarrow$ `Delivered`) with courier tracking details.
   - **Admin View:** Full transactional 12-state management pipeline (`Pending Payment`, `Pending Confirmation` for COD phone verification, `Processing`, `Ready to Ship`, `Shipped`, `Delivered`, `Cancelled`, `Return Requested`, `Refunded`).
5. **Multi-Variant Product Matrix:** Instant price, image, and SKU switching upon color/size selection.
6. **Unified API Service Layer:** Data fetching abstracted through an API client with mock route handlers (`/api/mock/*`), ensuring clean migration to Laravel REST API (`/api/v1/*`) by swapping configuration.
7. **Bilingual Engine:** `LocaleContext` enabling instantaneous zero-flicker toggling between English and বাংলা across UI chrome and product content.
8. **Customer Trust Features:** Verified reviews & photo ratings on PDP, floating WhatsApp support launcher, and 7-day self-service return modal on order history.

---

## 6. Architectural Clarifications from Builder Review

1. **Admin Architecture:** The Administrative Operations Suite is implemented within the Next.js application as a modern React-based admin portal (as allowed by SRS line 1668). It shares design tokens, UI components, and TypeScript domain models with the customer app, communicating with administrative REST API endpoints.
2. **Internationalization:** Implemented via client-side `LocaleContext` with cookie/localStorage persistence. This enables immediate language switching across the entire catalog and checkout without complex SSR redirection loops.
3. **Scope Completeness:** Includes the customer review block on PDPs, self-service return request modal, and floating WhatsApp support button.
4. **State Machine Cohesion:** Customer-facing UI displays the clean 5-step milestone stepper, while Admin order views support the full 12-state operational lifecycle.
5. **API & Persistence:** An abstracted API repository layer backed by Next.js route handlers and mock store ensures Server Component compatibility and provides a drop-in replacement when the Laravel REST API is deployed.

