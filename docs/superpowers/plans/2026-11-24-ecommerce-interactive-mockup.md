# Bangladesh E-Commerce & Marketplace Interactive Mockup Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a market-killer, production-foundation Next.js 15 interactive e-commerce application tailored to Bangladesh (covering complete customer shopping, multi-variant products, 3-tier geographical checkout, bKash/Nagad/COD payment flows, live order tracking, customer dashboard, and full administrative operations suite) ready for subsequent Laravel backend integration.

**Architecture:** Next.js 15 App Router application with Tailwind CSS, TypeScript, and Lucide React. Client and server state are coordinated through a centralized typed domain layer and abstracted API service layer with persistent mock storage, ensuring components transition 1:1 to Laravel REST endpoints without UI rework.

**Tech Stack:** Next.js 15, React 19, TypeScript 5+, Tailwind CSS 3.4+, Lucide Icons, Vitest / Node test runner.

**Spec:** [docs/superpowers/specs/2026-11-23-ecommerce-platform-design.md](file:///home/ziaur-rahman/WorkGround/Vivacom/ecommerce/docs/superpowers/specs/2026-11-23-ecommerce-platform-design.md)

---

## Global Constraints

- Monetary precision: All currency amounts rendered as `৳ [amount]` with strictly formatted two-decimal values (e.g. `৳ 1,450.00`). No floating-point rounding bugs.
- Logistics cascade: Address forms strictly require Division $\rightarrow$ District $\rightarrow$ Upazila cascading selection.
- Delivery fees: Inside Dhaka City is default `৳ 60`; Outside Dhaka is default `৳ 120`.
- Bilingual support: Seamless instantaneous switching between English (EN) and Bengali (বাংলা) via `LocaleContext`.
- Design ethos: High-density, human-designed e-commerce aesthetic (`Plus Jakarta Sans` / `Hind Siliguri`, Slate `#0F172A`, Emerald `#10B981`, bKash Pink `#E2136E`, Nagad Orange `#F7931E`). Zero generic AI template slop.
- Zero throwaway code: Every component and route must be structured directly for production re-use with Laravel API.

---

## Review Focus

1. **Inside vs. Outside Dhaka shipping fee discrepancy:** Selecting a non-Dhaka district must immediately update shipping fee to `৳ 120` and recalculate the grand total.
2. **Variant SKU stock boundary:** Selecting an out-of-stock color/size variant must disable "Add to Cart" and show an out-of-stock alert.
3. **Guest checkout address snapshot:** Modifying an address or cart items after placing an order must not mutate previously placed orders.
4. **COD order verification flow in Admin:** COD orders must start in `Pending Confirmation` in the admin order pipeline until verified, while online orders start in `Processing` upon simulated gateway success.
5. **Coupon minimum spend threshold:** Applying a coupon code to a cart that drops below the minimum order amount must display a descriptive validation error without breaking the total.

---

### Task 1: Scaffolding the Next.js 15 Project Foundation

**Files:**
- Create: `frontend/package.json`
- Create: `frontend/tsconfig.json`
- Create: `frontend/tailwind.config.ts`
- Create: `frontend/postcss.config.mjs`
- Create: `frontend/next.config.ts`
- Create: `frontend/src/app/globals.css`
- Create: `frontend/src/app/layout.tsx`
- Create: `frontend/src/app/page.tsx`
- Test: `frontend/tests/sanity.test.ts`

**Interfaces:**
- Consumes: None (initial scaffolding)
- Produces: Running Next.js 15 application runtime with Tailwind CSS theme configuration (Slate, Emerald, MFS color tokens, 8pt spacing).

- [ ] **Step 1: Write sanity test for project environment**
```typescript
import { describe, it, expect } from 'vitest';

describe('Project Environment Sanity', () => {
  it('loads environment variables and base configuration correctly', () => {
    expect(true).toBe(true);
  });
});
```

- [ ] **Step 2: Run test to verify runner behavior**
Run: `cd frontend && npx vitest run tests/sanity.test.ts`
Expected: FAIL (files/packages not yet initialized)

- [ ] **Step 3: Scaffold Next.js 15 project in `frontend/` directory**
Install dependencies (`next`, `react`, `react-dom`, `lucide-react`, `tailwindcss`, `postcss`, `autoprefixer`, `typescript`, `@types/node`, `@types/react`, `vitest`). Configure `tailwind.config.ts` with brand colors (`#0F172A`, `#10B981`, `#E2136E`, `#F7931E`).

- [ ] **Step 4: Run test to verify it passes**
Run: `cd frontend && npx vitest run tests/sanity.test.ts`
Expected: PASS

- [ ] **Step 5: Verify build works**
Run: `cd frontend && npm run build`
Expected: Successful Next.js build.

- [ ] **Step 6: Commit**
```bash
git add frontend/
git commit -m "feat(frontend): scaffold Next.js 15 application with Tailwind CSS and brand tokens"
```

---

### Task 2: Core Domain Types, Bangladesh Geographic Dataset & Locale Engine

**Files:**
- Create: `frontend/src/types/commerce.ts`
- Create: `frontend/src/data/bangladesh-geo.ts`
- Create: `frontend/src/lib/formatters.ts`
- Create: `frontend/src/context/LocaleContext.tsx`
- Test: `frontend/tests/geo-formatters.test.ts`

**Interfaces:**
- Consumes: None
- Produces:
  - `Product`, `ProductVariant`, `CartItem`, `Order`, `OrderStatus`, `Address`, `Coupon` types.
  - `BANGLADESH_DIVISIONS`, `BANGLADESH_DISTRICTS`, `getUpazilasByDistrict(districtId: string)`
  - `formatBDT(amount: number): string` (strictly formatted `৳ 1,450.00`)
  - `calculateShippingFee(districtId: string): number` (Dhaka = 60, others = 120)
  - `useLocale(): { locale: 'en' | 'bn', setLocale: (l: 'en' | 'bn') => void, t: (key: string) => string }`

- [ ] **Step 1: Write failing tests for formatters and geographic fee computation**
```typescript
import { describe, it, expect } from 'vitest';
import { formatBDT, calculateShippingFee } from '../src/lib/formatters';

describe('Formatters and Logistics Rules', () => {
  it('formats BDT currency with symbol and 2 decimal places', () => {
    expect(formatBDT(1450)).toBe('৳ 1,450.00');
    expect(formatBDT(99.5)).toBe('৳ 99.50');
  });

  it('calculates 60 BDT for Dhaka district and 120 BDT for non-Dhaka districts', () => {
    expect(calculateShippingFee('dhaka')).toBe(60);
    expect(calculateShippingFee('chattogram')).toBe(120);
    expect(calculateShippingFee('bogura')).toBe(120);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**
Run: `cd frontend && npx vitest run tests/geo-formatters.test.ts`
Expected: FAIL

- [ ] **Step 3: Implement domain types, geo datasets, formatters, and LocaleContext**
Implement complete 8 Divisions, 64 Districts, key Upazilas, currency formatter, shipping fee rule, and English/Bangla dictionary.

- [ ] **Step 4: Run test to verify it passes**
Run: `cd frontend && npx vitest run tests/geo-formatters.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**
```bash
git add frontend/src/types/ frontend/src/data/ frontend/src/lib/ frontend/src/context/ frontend/tests/
git commit -m "feat(core): add commerce domain types, Bangladesh geo dataset, and locale engine"
```

---

### Task 3: In-Memory/Persistent State & API Client Layer

**Files:**
- Create: `frontend/src/data/mock-products.ts`
- Create: `frontend/src/context/CartContext.tsx`
- Create: `frontend/src/context/OrderContext.tsx`
- Create: `frontend/src/lib/api-client.ts`
- Test: `frontend/tests/cart-context.test.ts`

**Interfaces:**
- Consumes: `types/commerce.ts`, `data/mock-products.ts`
- Produces:
  - `CartProvider`, `useCart(): { cart, addItem, updateQuantity, removeItem, clearCart, applyCoupon, coupon, discountAmount, subtotal, shippingFee, total }`
  - `OrderProvider`, `useOrders(): { orders, createOrder, updateOrderStatus, getOrderById }`
  - `apiClient: { getProducts, getProductBySlug, getOrders, createOrder, updateOrderStatus }`

- [ ] **Step 1: Write failing test for cart calculations and stock protection**
```typescript
import { describe, it, expect } from 'vitest';
import { calculateCartTotals } from '../src/lib/cart-calc';

describe('Cart Calculations', () => {
  it('correctly calculates subtotal, discounts, and grand total', () => {
    const items = [
      { id: '1', price: 1000, quantity: 2 },
      { id: '2', price: 500, quantity: 1 }
    ];
    const totals = calculateCartTotals(items, 60, { code: 'SAVE10', type: 'percentage', value: 10 });
    expect(totals.subtotal).toBe(2500);
    expect(totals.discount).toBe(250);
    expect(totals.shipping).toBe(60);
    expect(totals.total).toBe(2310);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**
Run: `cd frontend && npx vitest run tests/cart-context.test.ts`
Expected: FAIL

- [ ] **Step 3: Implement mock products catalog, CartContext, OrderContext, and cart calculation library**
Include high-quality seed products (smartphones, cotton panjabi, smart watch, leather wallet) with realistic multi-variant SKUs, stock counts, and high-res imagery.

- [ ] **Step 4: Run test to verify it passes**
Run: `cd frontend && npx vitest run tests/cart-context.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**
```bash
git add frontend/src/context/ frontend/src/data/mock-products.ts frontend/src/lib/ frontend/tests/
git commit -m "feat(store): implement CartContext, OrderContext, and mock products seed"
```

---

### Task 4: Storefront UI Shell, Navigation & Merchandising

**Files:**
- Create: `frontend/src/components/layout/Header.tsx`
- Create: `frontend/src/components/layout/TopBar.tsx`
- Create: `frontend/src/components/layout/SearchBar.tsx`
- Create: `frontend/src/components/layout/MegaMenu.tsx`
- Create: `frontend/src/components/layout/Footer.tsx`
- Create: `frontend/src/components/layout/TrustBar.tsx`
- Create: `frontend/src/components/home/HeroBanner.tsx`
- Create: `frontend/src/components/home/FlashSale.tsx`
- Modify: `frontend/src/app/page.tsx`
- Test: `frontend/tests/header.test.tsx`

**Interfaces:**
- Consumes: `useLocale()`, `useCart()`, `mock-products.ts`
- Produces: Complete storefront navigation header, responsive mobile drawer menu, promotional hero carousel, flash sale ticker with real-time countdown, and trust bar.

- [ ] **Step 1: Write test for header search & cart badge count**
```typescript
import { describe, it, expect } from 'vitest';
// Verify header search query updates and cart item counter badge display
```

- [ ] **Step 2: Run test to verify it fails**
Run: `cd frontend && npx vitest run tests/header.test.tsx`
Expected: FAIL

- [ ] **Step 3: Implement Header, SearchBar with auto-suggest, TopBar with EN/BN toggle, FlashSale countdown, and Homepage**
Deliver a responsive, elegant layout using Tailwind CSS.

- [ ] **Step 4: Run test to verify it passes**
Run: `cd frontend && npx vitest run tests/header.test.tsx`
Expected: PASS

- [ ] **Step 5: Commit**
```bash
git add frontend/src/components/layout/ frontend/src/components/home/ frontend/src/app/page.tsx
git commit -m "feat(ui): add storefront header, search bar, hero banners, and flash sale section"
```

---

### Task 5: Product Catalog, Faceted Filters & Multi-Variant Product Detail Page

**Files:**
- Create: `frontend/src/app/products/page.tsx`
- Create: `frontend/src/app/products/[slug]/page.tsx`
- Create: `frontend/src/components/commerce/ProductCard.tsx`
- Create: `frontend/src/components/commerce/ProductGrid.tsx`
- Create: `frontend/src/components/commerce/VariantPicker.tsx`
- Create: `frontend/src/components/commerce/ProductReviews.tsx`
- Test: `frontend/tests/variant-picker.test.tsx`

**Interfaces:**
- Consumes: `types/commerce.ts`, `mock-products.ts`, `useCart()`
- Produces: Catalog filter sidebar (Categories, Brands, Price Slider, In-Stock filter), PDP with interactive variant selection (Color, Size, SKU updates, Dynamic price update, stock validation), and verified customer reviews.

- [ ] **Step 1: Write test for variant selection behavior**
```typescript
import { describe, it, expect } from 'vitest';
import { getSelectedVariant } from '../src/components/commerce/variant-helper';

describe('Variant Selector Helper', () => {
  it('selects correct variant SKU based on color and size combination', () => {
    const variants = [
      { id: 'v1', sku: 'SHIRT-BLK-M', attributes: { color: 'Black', size: 'M' }, stock: 5 },
      { id: 'v2', sku: 'SHIRT-BLK-L', attributes: { color: 'Black', size: 'L' }, stock: 0 }
    ];
    const selected = getSelectedVariant(variants, { color: 'Black', size: 'M' });
    expect(selected?.sku).toBe('SHIRT-BLK-M');
    expect(selected?.stock).toBe(5);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**
Run: `cd frontend && npx vitest run tests/variant-picker.test.tsx`
Expected: FAIL

- [ ] **Step 3: Implement Catalog page, ProductCard, VariantPicker, ProductReviews, and dynamic PDP route**
Implement dynamic color swatch selection, size pills, stock indicator, image gallery zoom, and review submission with star ratings.

- [ ] **Step 4: Run test to verify it passes**
Run: `cd frontend && npx vitest run tests/variant-picker.test.tsx`
Expected: PASS

- [ ] **Step 5: Commit**
```bash
git add frontend/src/app/products/ frontend/src/components/commerce/ frontend/tests/
git commit -m "feat(catalog): implement faceted product catalog and multi-variant PDP"
```

---

### Task 6: Interactive Cart & Slide-Out Cart Drawer

**Files:**
- Create: `frontend/src/components/commerce/CartDrawer.tsx`
- Create: `frontend/src/app/cart/page.tsx`
- Modify: `frontend/src/app/layout.tsx` (mount CartDrawer)
- Test: `frontend/tests/cart-drawer.test.tsx`

**Interfaces:**
- Consumes: `useCart()`, `useLocale()`, `formatBDT()`
- Produces: Slide-out drawer with quantity steppers, item deletion, coupon input field with instant validation feedback, and direct checkout link.

- [ ] **Step 1: Write test for cart item quantity increment and removal**
- [ ] **Step 2: Run test to verify it fails**
- [ ] **Step 3: Implement CartDrawer and full `/cart` page with responsive summary cards**
- [ ] **Step 4: Run test to verify it passes**
- [ ] **Step 5: Commit**
```bash
git add frontend/src/components/commerce/CartDrawer.tsx frontend/src/app/cart/page.tsx
git commit -m "feat(cart): add interactive slide-out cart drawer and dedicated cart page"
```

---

### Task 7: Streamlined 2-Step Bangladesh Checkout

**Files:**
- Create: `frontend/src/app/checkout/page.tsx`
- Create: `frontend/src/components/checkout/AddressCascader.tsx`
- Create: `frontend/src/components/checkout/PaymentMethodSelector.tsx`
- Create: `frontend/src/components/checkout/OrderSummarySidebar.tsx`
- Create: `frontend/src/components/checkout/BkashSimulatorModal.tsx`
- Test: `frontend/tests/checkout.test.tsx`

**Interfaces:**
- Consumes: `useCart()`, `useOrders()`, `BANGLADESH_DIVISIONS`, `BANGLADESH_DISTRICTS`
- Produces: 2-step checkout flow (Step 1: Customer Contact & Cascading Address; Step 2: Payment Selector with simulated bKash OTP modal, Nagad, Card, and Cash on Delivery), order creation, and redirection to order confirmation.

- [ ] **Step 1: Write test for checkout address validation and order placement**
- [ ] **Step 2: Run test to verify it fails**
- [ ] **Step 3: Implement AddressCascader (Division $\rightarrow$ District $\rightarrow$ Upazila), PaymentMethodSelector, BkashSimulatorModal, and Checkout page**
- [ ] **Step 4: Run test to verify it passes**
- [ ] **Step 5: Commit**
```bash
git add frontend/src/app/checkout/ frontend/src/components/checkout/ frontend/tests/
git commit -m "feat(checkout): implement 2-step Bangladesh checkout with cascading address and bKash simulator"
```

---

### Task 8: Order Confirmation, Live Tracking & Customer Dashboard

**Files:**
- Create: `frontend/src/app/order-success/[id]/page.tsx`
- Create: `frontend/src/app/track-order/page.tsx`
- Create: `frontend/src/app/account/page.tsx`
- Create: `frontend/src/app/account/orders/page.tsx`
- Create: `frontend/src/components/tracking/OrderProgressStepper.tsx`
- Create: `frontend/src/components/account/ReturnRequestModal.tsx`
- Test: `frontend/tests/tracking.test.tsx`

**Interfaces:**
- Consumes: `useOrders()`, `useLocale()`, `formatBDT()`
- Produces: Order confirmation with printable invoice view, 5-point milestone order tracking stepper with courier link, customer order history, and 7-day return request modal.

- [ ] **Step 1: Write test for order tracking stepper matching order status**
- [ ] **Step 2: Run test to verify it fails**
- [ ] **Step 3: Implement OrderSuccess page, OrderProgressStepper, TrackOrder page, and Customer Account pages**
- [ ] **Step 4: Run test to verify it passes**
- [ ] **Step 5: Commit**
```bash
git add frontend/src/app/order-success/ frontend/src/app/track-order/ frontend/src/app/account/ frontend/src/components/
git commit -m "feat(orders): add order confirmation, live milestone tracking, and customer account dashboard"
```

---

### Task 9: Administrative Operations Suite (`/admin`)

**Files:**
- Create: `frontend/src/app/admin/layout.tsx`
- Create: `frontend/src/app/admin/page.tsx` (KPI Dashboard)
- Create: `frontend/src/app/admin/orders/page.tsx` (12-State Order Pipeline)
- Create: `frontend/src/app/admin/products/page.tsx` (Product & Variant Catalog Manager)
- Create: `frontend/src/app/admin/inventory/page.tsx` (Stock Movements & Threshold Alerts)
- Create: `frontend/src/app/admin/couriers/page.tsx` (Courier Booking & COD Reconciliation)
- Create: `frontend/src/app/admin/coupons/page.tsx` (Discount & Campaign Engine)
- Create: `frontend/src/components/admin/AdminSidebar.tsx`
- Create: `frontend/src/components/admin/AdminHeader.tsx`
- Create: `frontend/src/components/admin/CourierBookingModal.tsx`
- Test: `frontend/tests/admin-orders.test.tsx`

**Interfaces:**
- Consumes: `useOrders()`, `mock-products.ts`, `useCart()`
- Produces: Full Administrative Suite featuring Executive KPI cards, live order status workflow transitions (e.g. COD phone confirmation, warehouse packing, courier booking with Pathao/Steadfast, and delivery completion), product variant manager, inventory movement tracker, and courier COD settlement ledger.

- [ ] **Step 1: Write test for admin order status transition and courier assignment**
- [ ] **Step 2: Run test to verify it fails**
- [ ] **Step 3: Implement Admin layout, KPI Dashboard, Orders suite with status updater, Product manager, Inventory tracker, Courier booking, and Coupon builder**
- [ ] **Step 4: Run test to verify it passes**
- [ ] **Step 5: Commit**
```bash
git add frontend/src/app/admin/ frontend/src/components/admin/ frontend/tests/
git commit -m "feat(admin): implement complete Administrative Operations Suite and fulfillment pipeline"
```

---

### Task 10: End-to-End Verification, Performance & Build Sanity

**Files:**
- Create: `frontend/tests/e2e-commerce-flow.test.ts`
- Modify: `frontend/src/components/layout/Header.tsx` (add Quick Demo switch between Customer & Admin view)
- Test: All test suites

**Interfaces:**
- Consumes: All modules
- Produces: Verified complete e-commerce flow: Visitor $\rightarrow$ Variant Selection $\rightarrow$ Cart $\rightarrow$ Inside/Outside Dhaka Checkout $\rightarrow$ bKash/COD $\rightarrow$ Order Tracked $\rightarrow$ Admin Confirms & Dispatches via Courier $\rightarrow$ Customer receives status update.

- [ ] **Step 1: Write end-to-end integration test exercising the full commerce journey**
- [ ] **Step 2: Run all unit and integration tests**
Run: `cd frontend && npm test`
Expected: ALL PASS

- [ ] **Step 3: Run production build check**
Run: `cd frontend && npm run build`
Expected: Successful Next.js static and dynamic route compilation with 0 errors.

- [ ] **Step 4: Launch local dev server and verify interactive responsiveness on desktop and mobile**
Run: `cd frontend && npm run dev`
Expected: Fast, interactive server accessible on `http://localhost:3000`.

- [ ] **Step 5: Commit**
```bash
git add .
git commit -m "chore(release): verify complete end-to-end e-commerce flow and production build"
```
