# Visual Design System & UI/UX Standards (VISUAL_GUIDE.md)

**Platform:** Bangladesh E-Commerce & Marketplace  
**Aesthetic Philosophy:** Premium, Modern Minimalist, Trust-Inspiring, High Information Density.  
**Strict Anti-Pattern Rule:** Absolutely **zero AI-generated tropes** (no generic purple/neon glows, no meaningless decorative gradient blobs, no empty cards with low contrast, no generic placeholder copy).

---

## 1. Brand Identity & Color System

The color palette is engineered to communicate corporate stability, transactional security, and clear conversion paths. It aligns with top-tier Scandinavian and British luxury commerce (e.g., ASOS, MR PORTER, Shopify Hydrogen) while respecting local cultural familiarity (authentic bKash and Nagad branding).

### Primary Color Tokens

| Token Name | Hex Code | Role & Usage |
| :--- | :--- | :--- |
| **Brand Primary (Slate Ink)** | `#0F172A` (Slate 900) | Primary headers, navigation bar, hero typography, primary CTAs. Authoritative and grounded. |
| **Brand Secondary (Deep Forest)**| `#047857` (Emerald 700) | Secondary brand touchpoints, badges, verified purchase pills. |
| **Brand Accent (Vibrant Emerald)**| `#10B981` (Emerald 500) | Primary conversion buttons ("Add to Cart", "Place Order"), checkout highlights, active tabs. High conversion green. |
| **Surface Dark** | `#1E293B` (Slate 800) | Secondary headers, table headers, dark badges. |
| **Surface Light (Off-White Canvas)** | `#F8FAFC` (Slate 50) | Main background color. Warmer and gentler on the eyes than pure `#FFFFFF`. |
| **Surface Card (Clean Pure White)** | `#FFFFFF` | Product cards, modal dialogs, drawer panels, table bodies. |
| **Border Neutral (Hairline)** | `#E2E8F0` (Slate 200) | 1px clean separation lines, card outlines, form input borders. |

### Semantic & E-Commerce Status Tokens

| Semantic Token | Hex Code | Purpose & Context |
| :--- | :--- | :--- |
| **Sale / Discount (Crimson Spark)** | `#EF4444` (Red 500) | Discount badges (`-25% OFF`), Flash sale countdowns, stock urgency (`Only 2 left`). |
| **Warning / Attention (Warm Amber)** | `#F59E0B` (Amber 500) | `Pending Confirmation` order status, low stock warnings, star ratings. |
| **Success / Delivered (Forest Green)**| `#10B981` (Emerald 500) | Order `Delivered` status, payment confirmed checkmarks, coupon applied alert. |
| **Info / Shipped (Royal Indigo)** | `#3B82F6` (Blue 500) | Order `Shipped` status, tracking events, info alerts. |

### Local Payment Identity Colors

| Provider | Hex Code | Usage |
| :--- | :--- | :--- |
| **bKash** | `#E2136E` | Official bKash brand pink for payment selector badges. |
| **Nagad** | `#F7931E` | Official Nagad brand orange for payment selector badges. |
| **COD (Cash on Delivery)** | `#0D9488` | Teal badge indicating cash collection on doorstep. |
| **Visa / Mastercard** | `#1E3A8A` | Deep blue bank card badge. |

---

## 2. Typography & Font Hierarchy

A dual-font strategy delivers crisp legibility across both English and Bengali without glyph clipping or baseline jitter.

1. **English Font Family:** `Plus Jakarta Sans`, `Inter`, system-ui, sans-serif.
   - Clean geometric modern sans-serif with tall x-height, engineered for digital interfaces and commerce readability.
2. **Bengali Font Family:** `Hind Siliguri`, `Noto Sans Bengali`, sans-serif.
   - Outstanding rendering of complex Bengali conjuncts (যুক্তবর্ণ), preserving native aesthetic elegance.
3. **Monospace & Numerical Data:** `font-mono`, `tabular-nums`.
   - Used for SKU numbers, Order IDs (`#ORD-90823`), tracking numbers, and currency values (`৳ 1,450.00`) to guarantee numerical alignment in tables and invoices.

### Type Scale

| Level | Size | Weight | Line Height | Usage |
| :--- | :--- | :--- | :--- | :--- |
| **Display Hero** | 2.25rem (36px) | Bold (700) | 1.2 | Homepage promotional hero headlines |
| **H1 (Page Title)** | 1.875rem (30px) | Bold (700) | 1.25 | Product title on PDP, Admin section headers |
| **H2 (Section Title)** | 1.5rem (24px) | SemiBold (600) | 1.3 | "Flash Sales", "Featured Categories", "Recent Orders" |
| **H3 (Card Header)** | 1.125rem (18px) | SemiBold (600) | 1.4 | Product card titles, modal dialog headers |
| **Body Standard** | 0.875rem (14px) | Regular (400) | 1.5 | Product descriptions, form field values, body text |
| **Body Small / Meta** | 0.75rem (12px) | Medium (500) | 1.4 | SKU tags, delivery estimates, breadcrumbs, timestamp |
| **Price Hero** | 1.5rem (24px) | Bold (700) | 1.0 | Selling price display on PDP (`৳ 2,499`) |

---

## 3. Spacing, Grid & Layout Principles

1. **Strict 8-Point Grid:**
   - All padding, margins, gaps, and heights conform to multiples of 4px / 8px: `gap-2` (8px), `gap-4` (16px), `gap-6` (24px), `p-6` (24px), `h-10` (40px).
2. **Information Density:**
   - High information density modeled after modern global leaders (ASOS, Shopify Hydrogen). No giant wasteful empty cards. Product cards feature compact padding (`p-3` or `p-4`), concise titles with 2-line clamp (`line-clamp-2`), prominent pricing, and one-tap quick-action buttons.
3. **Responsive Breakpoints:**
   - `sm`: 640px (Mobile landscape)
   - `md`: 768px (Tablets / Foldables)
   - `lg`: 1024px (Laptops / Small desktop)
   - `xl`: 1280px (Standard desktop container, max-w-7xl)
   - `2xl`: 1536px (Large monitors)

---

## 4. Component Patterns & UX Affordances

### Product Card
- **Aspect Ratio:** 1:1 square image or 4:5 portrait ratio with subtle hover zoom (`scale-105 transition duration-300`).
- **Badges:** Top-left discount badge (`-20%`), top-right wishlist heart button.
- **Variant Indicators:** Small color dots or size chips indicating available combinations.
- **Price Block:** Prominent bold current price (`৳1,200`), muted strikethrough regular price (`৳1,500`), and percentage saved.
- **Actions:** Quick "Add to Cart" button that triggers the slide-out cart drawer without navigating away from the catalog.

### Slide-Out Cart Drawer
- Smooth slide-in from right (`w-full sm:max-w-md`).
- Cart items with thumbnail, title, selected variant pill, stepper quantity selector (`- 1 +`), and item delete button.
- Sticky footer containing:
  - Subtotal and estimated shipping notice.
  - Coupon discount input with immediate feedback.
  - Full-width high-contrast "Proceed to Checkout" button showing final amount (`৳3,450`).

### Streamlined 2-Step Checkout
- **Step 1: Contact & Delivery:**
  - Phone number with auto `+880` prefix.
  - Division dropdown $\rightarrow$ District dropdown $\rightarrow$ Upazila dropdown (automatically updates delivery charge).
  - Detailed address textarea.
- **Step 2: Payment & Order Confirmation:**
  - Interactive radio cards for bKash, Nagad, Card, and Cash on Delivery.
  - Summary sidebar with order item breakdown, shipping fee, discount, and grand total.
  - Instant "Confirm Order" button.

### Order Tracking Stepper
- 5-point milestone progress bar: `Order Placed` $\rightarrow$ `Confirmed` $\rightarrow$ `Processing` $\rightarrow$ `Shipped` $\rightarrow$ `Delivered`.
- Status color coding: Green checkmark for completed steps, pulsating green for in-progress, muted gray for pending.
- Courier tracking consignment card with external tracking link to Pathao/Steadfast.

### Administrative Command Center
- Left navigation sidebar with clear section groupings:
  - **Overview:** Dashboard & Analytics.
  - **Commerce Operations:** Orders, Shipments & Couriers, COD Reconciliation.
  - **Catalog Management:** Products, Categories, Brands, Inventory & Stock.
  - **Marketing & Retention:** Coupons, Banners, Customer Reviews, Support Tickets.
  - **Settings:** General Settings, Payment Gateways, Delivery Zones.
- Top bar with real-time notifications, admin profile, and quick storefront preview link.
- Data tables with search, status filter pills, pagination, and bulk export actions.
