# Bangladesh E-Commerce & Marketplace Interactive Frontend Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a production-foundation Next.js 15 interactive e-commerce web application featuring the complete customer shopping experience (catalog, multi-variant products, cart drawer, 2-step Bangladesh checkout with cascading address selection, bKash/Nagad/COD payment simulators, order tracking, customer account dashboard) and full administrative operations suite (executive KPIs, 12-state order fulfillment pipeline, inventory tracker, courier booking, coupons).

**Architecture:** Next.js 15 App Router with TypeScript and Tailwind CSS. Business logic and state management are centralized in modular React Context providers and an abstracted API client layer with mock data stores simulating the upstream Laravel 12 REST API contract (`/api/mock/*`). Designed with zero throwaway code—every component and model transfers directly to production when Laravel is connected.

**Tech Stack:** Next.js 15, React 19, TypeScript 5, Tailwind CSS 3.4, Lucide React icons.

**Spec:** `docs/superpowers/specs/2026-11-23-ecommerce-platform-design.md`, `docs/PRD.md`, `docs/APP_FLOW.md`, `docs/VISUAL_GUIDE.md`, `docs/ARD.md`.

---

## Global Constraints

- Monetary precision: All prices and monetary calculations strictly use 2 decimal places in BDT (`৳`). Zero floating-point rounding errors.
- Bangladesh Address Hierarchy: Mandatory 3-tier cascade (`Division` $\rightarrow$ `District` $\rightarrow$ `Upazila/Thana`). Dynamic delivery fees: Inside Dhaka = ৳60, Outside Dhaka = ৳120.
- Bilingual Localization: Dual-language support across all customer UI and mock products (English and বাংলা) via `LocaleContext`.
- Design Standard: High information density, modern minimalist 8pt grid, slate/emerald color palette, authentic MFS brand badges (bKash `#E2136E`, Nagad `#F7931E`). No AI-generated tropes or generic template aesthetics.
- State Persistence: Customer cart, placed orders, and admin changes persist across page reloads via localStorage and in-memory mock repository.

---

## Review Focus

1. **Address Hierarchy Cascading:** Changing Division must reset District and Upazila; changing District must recalculate the delivery charge (Inside Dhaka: ৳60, Outside Dhaka: ৳120).
2. **Variant Matrix SKU & Price Switching:** Selecting different colors or sizes on PDP must update SKU, stock status, regular price, selling price, and gallery image immediately.
3. **Cart Quantity Bounds:** Quantity increments must be hard-capped at current variant available inventory; cannot decrement below 1.
4. **Order Status Synchronization:** Orders placed via checkout must appear immediately in Admin Orders with initial status (`Pending Confirmation` for COD, `Confirmed` for bKash), and status changes in Admin must immediately update the customer tracking screen.
5. **Coupon Rules Validation:** Coupons must enforce minimum order amounts and maximum discount caps accurately.

---

## Task Decomposition

### Task 1: Next.js 15 Project Scaffolding & Design System Setup
**Files:**
- Create: `frontend/package.json`, `frontend/tsconfig.json`, `frontend/tailwind.config.ts`, `frontend/postcss.config.mjs`, `frontend/src/app/globals.css`, `frontend/src/app/layout.tsx`

- [ ] **Step 1: Scaffold Next.js 15 project in `frontend/` directory with TypeScript, Tailwind CSS, and Lucide React**
- [ ] **Step 2: Configure Tailwind theme with Brand Color Tokens (`slate-900`, `emerald-600`, `emerald-500`, `bKash`, `Nagad`) and font families**
- [ ] **Step 3: Setup `globals.css` with clean CSS reset, tabular numbers font utility, and custom scrollbar styling**
- [ ] **Step 4: Verify build with `npm run build`**

---

### Task 2: Core Domain Types, Bangladesh Geographic Dataset, and Mock Catalog Data
**Files:**
- Create: `frontend/src/types/index.ts`
- Create: `frontend/src/data/bangladesh-locations.ts`
- Create: `frontend/src/data/mock-products.ts`
- Create: `frontend/src/data/mock-couriers.ts`

- [ ] **Step 1: Define TypeScript interfaces for `Product`, `Variant`, `CartItem`, `Order`, `Address`, `Customer`, `Courier`, `Coupon`**
- [ ] **Step 2: Create complete Bangladesh geographic dataset mapping 8 Divisions, 64 Districts, and key Upazilas with Dhaka zone classification**
- [ ] **Step 3: Create realistic mock product catalog spanning Electronics, Lifestyle, Fashion with bilingual EN/BN text, multiple variants, SKUs, and stock counts**
- [ ] **Step 4: Test dataset export integrity with a quick node test script**

---

### Task 3: Global Context Providers (Locale, Cart, Auth, Order State)
**Files:**
- Create: `frontend/src/context/LocaleContext.tsx`
- Create: `frontend/src/context/CartContext.tsx`
- Create: `frontend/src/context/AuthContext.tsx`
- Create: `frontend/src/context/OrderContext.tsx`
- Create: `frontend/src/lib/formatters.ts` (currency & date utilities)

- [ ] **Step 1: Implement `LocaleContext` with English/Bangla dictionary for core navigation and currency formatters**
- [ ] **Step 2: Implement `CartContext` with localStorage sync, add/remove/update quantity with stock bounding, and coupon application**
- [ ] **Step 3: Implement `AuthContext` with mock customer login/logout, guest mode, and admin toggle**
- [ ] **Step 4: Implement `OrderContext` with persistent orders array, order placement method, and status transition pipeline**
- [ ] **Step 5: Write unit tests verifying cart subtotal, discount, and stock restriction logic**

---

### Task 4: Storefront Shell & Navigation (Header, Search, MegaMenu, Footer)
**Files:**
- Create: `frontend/src/components/layout/Navbar.tsx`
- Create: `frontend/src/components/layout/CategoryNav.tsx`
- Create: `frontend/src/components/layout/Footer.tsx`
- Create: `frontend/src/components/layout/TrustBar.tsx`
- Create: `frontend/src/components/layout/WhatsAppButton.tsx`

- [ ] **Step 1: Build responsive top bar with phone/helpline, language toggle (EN/BN), and admin quick-switch link**
- [ ] **Step 2: Build main navigation bar with logo, live keyword search input with dropdown preview, wishlist count, and cart count trigger**
- [ ] **Step 3: Build category mega-menu navigation bar with multi-level category hover drawer**
- [ ] **Step 4: Build TrustBar highlighting 100% Authentic, 7-Day Return, Nationwide Delivery, and Support**
- [ ] **Step 5: Build comprehensive e-commerce Footer with policies, payment badges (bKash, Nagad, Visa), and contact info**

---

### Task 5: Homepage Merchandising (Hero Banners, Flash Sale, Category Grid, Product Showcases)
**Files:**
- Create: `frontend/src/components/commerce/HeroBanner.tsx`
- Create: `frontend/src/components/commerce/FlashSaleSection.tsx`
- Create: `frontend/src/components/commerce/CategoryGrid.tsx`
- Create: `frontend/src/components/commerce/ProductCard.tsx`
- Create: `frontend/src/app/page.tsx`

- [ ] **Step 1: Build HeroBanner carousel with responsive promotional banners and direct action CTA buttons**
- [ ] **Step 2: Build FlashSaleSection with active real-time countdown timer, claimed percentage bar, and discount badges**
- [ ] **Step 3: Build ProductCard component with aspect ratio image, discount pill, rating stars, price block, and quick 'Add to Cart' trigger**
- [ ] **Step 4: Assemble Homepage featuring Featured Deals, Best Sellers, Category Cards, and Brand sections**

---

### Task 6: Product Catalog & Product Details Page (PDP)
**Files:**
- Create: `frontend/src/app/products/page.tsx` (Catalog & Faceted Search)
- Create: `frontend/src/components/commerce/ProductFilters.tsx`
- Create: `frontend/src/app/products/[slug]/page.tsx` (PDP)
- Create: `frontend/src/components/commerce/ProductGallery.tsx`
- Create: `frontend/src/components/commerce/VariantPicker.tsx`
- Create: `frontend/src/components/commerce/ProductReviews.tsx`

- [ ] **Step 1: Build catalog listing page with category, brand, price slider, and availability filters with responsive mobile filter sheet**
- [ ] **Step 2: Build Product Details Page with breadcrumbs, title (bilingual), SKU, rating, stock status, and pricing**
- [ ] **Step 3: Build interactive VariantPicker dynamically updating price, SKU, inventory, and thumbnail upon color/size selection**
- [ ] **Step 4: Build ProductGallery with thumbnail strip, main preview, and image zoom affordance**
- [ ] **Step 5: Build ProductReviews section displaying verified buyer reviews, photo attachments, and rating summary**

---

### Task 7: Slide-Out Cart Drawer & Dedicated Cart Page
**Files:**
- Create: `frontend/src/components/commerce/CartDrawer.tsx`
- Create: `frontend/src/app/cart/page.tsx`

- [ ] **Step 1: Build slide-out CartDrawer with backdrop blur, item list, variant details, and animated entry**
- [ ] **Step 2: Build quantity stepper controls with real-time stock ceiling enforcement and item removal**
- [ ] **Step 3: Build coupon code input form with instant discount calculation and error feedback**
- [ ] **Step 4: Build sticky checkout summary footer with subtotal, estimated shipping preview, and "Proceed to Checkout" button**
- [ ] **Step 5: Create full-page `/cart` view with table layout for desktop shoppers**

---

### Task 8: Streamlined 2-Step Checkout & Simulated Payment Gateways
**Files:**
- Create: `frontend/src/app/checkout/page.tsx`
- Create: `frontend/src/components/checkout/AddressCascader.tsx`
- Create: `frontend/src/components/checkout/PaymentSelector.tsx`
- Create: `frontend/src/components/checkout/BkashSimulatorModal.tsx`

- [ ] **Step 1: Build Step 1 Contact & Delivery form with phone input, division/district/upazila cascader, and address textarea**
- [ ] **Step 2: Automatically calculate delivery fee: ৳60 for Dhaka District, ৳120 for outside Dhaka**
- [ ] **Step 3: Build Step 2 Payment Method Selector featuring Cash on Delivery, bKash, Nagad, and Credit/Debit Card**
- [ ] **Step 4: Build interactive bKash Sandbox Modal simulating mobile number input, OTP verification, and PIN confirmation**
- [ ] **Step 5: Implement order submission creating a formal order record in `OrderContext` and redirecting to confirmation**

---

### Task 9: Order Confirmation, Invoice Generation & Live Tracking Stepper
**Files:**
- Create: `frontend/src/app/order-success/[id]/page.tsx`
- Create: `frontend/src/app/track-order/page.tsx`
- Create: `frontend/src/components/tracking/OrderProgressStepper.tsx`
- Create: `frontend/src/components/tracking/InvoiceView.tsx`

- [ ] **Step 1: Build Order Success screen displaying generated Order ID (`#ORD-XXXXX`), payment status, and order item recap**
- [ ] **Step 2: Build printable/downloadable Invoice view with company branding, tax breakdown, and QR code placeholder**
- [ ] **Step 3: Build public `/track-order` lookup page searching by Order ID + Phone Number**
- [ ] **Step 4: Build OrderProgressStepper visualizing the 5 stages with active timestamps and courier consignment link (Steadfast/Pathao)**

---

### Task 10: Customer Account Dashboard & 7-Day Return Portal
**Files:**
- Create: `frontend/src/app/account/page.tsx`
- Create: `frontend/src/app/account/orders/page.tsx`
- Create: `frontend/src/app/account/wishlist/page.tsx`
- Create: `frontend/src/components/account/ReturnRequestModal.tsx`

- [ ] **Step 1: Build Customer Account portal layout with profile overview, delivery addresses, and statistics**
- [ ] **Step 2: Build Order History page with status tags, re-order button, and view invoice button**
- [ ] **Step 3: Build self-service 7-Day Return Request Modal with reason dropdown, description, and photo upload simulation**
- [ ] **Step 4: Build Wishlist page with instant "Move to Cart" action**

---

### Task 11: Administrative Operations Suite: KPI Dashboard & 12-State Order Pipeline
**Files:**
- Create: `frontend/src/app/admin/layout.tsx`
- Create: `frontend/src/app/admin/page.tsx` (Executive KPI Dashboard)
- Create: `frontend/src/app/admin/orders/page.tsx` (Order Pipeline)
- Create: `frontend/src/components/admin/CourierBookingModal.tsx`

- [ ] **Step 1: Build Admin Shell layout with responsive collapsible sidebar, top navigation, and quick link back to storefront**
- [ ] **Step 2: Build Executive KPI Dashboard displaying Today's Revenue, Total Orders, Pending Phone Confirmations, and Delivery Rate**
- [ ] **Step 3: Build Order Management data-table with status filter pills, search by customer phone/order ID, and date range**
- [ ] **Step 4: Implement 12-state order status transition actions (`Confirm COD`, `Mark Processing`, `Assign Courier`, `Mark Delivered`, `Cancel`)**
- [ ] **Step 5: Build Courier Booking Modal with one-click Pathao/Steadfast consignment booking and tracking generation**

---

### Task 12: Administrative Operations Suite: Products, Inventory & Coupon Engine
**Files:**
- Create: `frontend/src/app/admin/products/page.tsx`
- Create: `frontend/src/app/admin/inventory/page.tsx`
- Create: `frontend/src/app/admin/coupons/page.tsx`

- [ ] **Step 1: Build Product Management table with search, category filtering, stock alerts, and quick edit stock/price**
- [ ] **Step 2: Build Inventory Management page showing SKU stock movements, low-stock alerts ($\le 5$), and restock action**
- [ ] **Step 3: Build Coupon Management page with active discount campaigns, min-spend rules, expiry date, and usage tracker**

---

### Task 13: End-to-End Verification, Visual Polish, and Production Build Test
**Files:**
- Test all customer and administrative workflows
- Verify build with `npm run build`

- [ ] **Step 1: Execute complete customer checkout flow for both COD and bKash, verifying cart clearance and order creation**
- [ ] **Step 2: Verify dynamic delivery fee calculation for inside Dhaka (Dhaka District $\rightarrow$ ৳60) vs outside Dhaka (Chittagong $\rightarrow$ ৳120)**
- [ ] **Step 3: Transition placed order in Admin from `Pending Confirmation` $\rightarrow$ `Confirmed` $\rightarrow$ `Shipped` with Steadfast Courier, and verify live update on Customer Tracking screen**
- [ ] **Step 4: Verify bilingual switcher (English $\leftrightarrow$ বাংলা) updates all key navigation and buttons**
- [ ] **Step 5: Run `npm run build` to confirm zero TypeScript, lint, or packaging errors**
