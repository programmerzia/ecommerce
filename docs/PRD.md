# Product Requirements Document (PRD)

**Project Name:** Bangladesh E-Commerce & Marketplace Platform  
**Document Version:** 2.0  
**Target Market:** Bangladesh  
**Currency:** BDT (৳)  
**Primary Tech Stack:** Next.js 15, Tailwind CSS, TypeScript, Laravel 12 REST API, MySQL 8.0, Redis, Flutter  

---

## 1. System Overview & Scope

The platform is designed as an ultra-fast, high-converting digital commerce ecosystem tailored specifically for Bangladesh. It launches with a first-party single-vendor catalog and transitions into a multi-vendor marketplace without rebuilding or schema migrations.

### Functional Scope Modules

```
1. Authentication & Security      6. Payment & Financial Engine    11. Customer Support & Tickets
2. Homepage & CMS Content         7. Order Management Pipeline     12. Reviews & Verified Ratings
3. Product & Multi-Variant Catalog 8. Inventory & Stock Engine      13. Returns & Refunds
4. Cart & Customer Wishlist       9. Courier & Logistics Suite     14. Admin Control Center
5. Bangladesh Checkout Engine    10. Marketing, Coupons & Deals    15. Multi-Vendor Foundation
```

---

## 2. Module Specifications

### Module 1: Authentication & User Security
- **PRD-AUTH-01 (Registration & Login):**
  - Registration via Bangladeshi mobile number (`+8801XXXXXXXXX`) with full name and optional email.
  - SMS OTP verification using configurable SMS gateways with 120-second expiration and rate-limiting (max 3 resends per hour).
  - Password login or OTP-based passwordless login.
  - Guest checkout option without mandatory pre-registration.
- **PRD-AUTH-02 (Session & Security):**
  - Laravel Sanctum token-based authentication.
  - Guest cart token mapped to guest session and merged upon user login.
  - Role-based authorization: Super Admin, Operations Manager, Inventory Manager, Delivery Manager, Customer Support, Customer.

### Module 2: Homepage & Dynamic Merchandising
- **PRD-HOME-01 (Visual Merchandising):**
  - High-impact promotional hero banners with responsive desktop/mobile picture elements.
  - Category quick-browse pill grid with visual iconography.
  - Flash Sale section featuring active countdown timer and real-time claimed percentage bar.
  - Featured, Best-selling, and New Arrivals product sections with responsive carousels and grid view.
  - Trust bar: Free Delivery over ৳2,000, 7-Day Easy Return, 100% Authentic Guarantee, 24/7 Support.
- **PRD-HOME-02 (CMS Content):**
  - Admin-managed policies (Return Policy, Privacy, Terms, Delivery Guidelines).
  - Bilingual switcher (English / বাংলা) across all system navigational elements.

### Module 3: Product Catalog & Multi-Variant Matrix
- **PRD-PROD-01 (Product Attributes):**
  - Dual-language names & descriptions (Bangla & English).
  - Hierarchical categories (e.g., Electronics $\rightarrow$ Mobile Accessories $\rightarrow$ Fast Chargers).
  - Brand association with logo and SEO slugs.
- **PRD-PROD-02 (Variant Matrix):**
  - Flexible variant combinations (Color, Size, Storage, Material).
  - Unique SKU per variant with independent regular price, selling price, and real-time inventory count.
  - Dynamic image swapping upon variant selection on the Product Details Page (PDP).
- **PRD-PROD-03 (Search & Filter):**
  - Real-time instant search with typo-tolerance, SKU match, and category suggestions.
  - Faceted sidebar filters: Category, Brand, Price Range slider, Rating, and Variant Attributes.

### Module 4: Cart & Wishlist
- **PRD-CART-01 (Cart Mechanics):**
  - Persistent guest cart stored via local storage + backend token.
  - Slide-out cart drawer with instant quantity increment/decrement.
  - Real-time stock validation preventing quantity from exceeding available inventory.
  - Coupon code entry field with instant discount calculation and feedback.
  - Wishlist toggle on all product cards and product detail pages.

### Module 5: Bangladesh Checkout Engine
- **PRD-CHK-01 (Location & Delivery Hierarchy):**
  - 3-tier geographical cascade: Division $\rightarrow$ District $\rightarrow$ Upazila/Thana $\rightarrow$ Full street address.
  - Dynamic delivery fee computation:
    - Inside Dhaka: ৳60 (Standard 24-48 hours).
    - Dhaka Suburbs: ৳100.
    - Outside Dhaka: ৳120 - ৳150 (3-5 business days).
- **PRD-CHK-02 (Checkout Modes):**
  - Single-screen streamlined 2-step checkout:
    - Step 1: Customer Info & Delivery Address.
    - Step 2: Payment Method Selection & Final Review.
  - One-click account creation checkbox for guest buyers.

### Module 6: Payment & Financial Engine
- **PRD-PAY-01 (Payment Methods):**
  - **Cash on Delivery (COD):** Available nationwide with configurable max order value threshold.
  - **bKash:** Seamless mobile financial service payment.
  - **Nagad:** Direct MFS payment gateway integration.
  - **Debit/Credit Cards:** Visa and Mastercard processed via domestic aggregators (SSLCommerz / aamarPay).
- **PRD-PAY-02 (Financial Safeguards):**
  - Strict `DECIMAL(12,2)` precision for all currency calculations.
  - Idempotent payment webhook processing to prevent double-charging or duplicate order fulfillment.
  - Automated stock deduction only upon confirmed payment (or upon order placement for COD).

### Module 7: Order Management Pipeline
- **PRD-ORD-01 (Order Status State Machine):**
  - 12 granular order statuses:
    1. `Pending Payment` (Awaiting gateway callback)
    2. `Pending Confirmation` (Awaiting phone/OTP verification for COD)
    3. `Confirmed` (Verified and approved for packing)
    4. `Processing` (Being picked and packed at warehouse)
    5. `Ready to Ship` (Packaged with invoice and shipping label attached)
    6. `Shipped` (Handed over to courier partner)
    7. `Out for Delivery` (Rider carrying parcel for last-mile delivery)
    8. `Delivered` (Successfully delivered and signed)
    9. `Cancelled` (Cancelled before dispatch)
    10. `Return Requested` (Customer initiated return request)
    11. `Returned` (Item returned to merchant warehouse)
    12. `Refunded` (Monetary refund settled)
- **PRD-ORD-02 (Order Tracking & Invoices):**
  - Public order tracking page accessible via Order ID + Customer Phone number.
  - Step-by-step visual progress stepper with courier tracking number link.
  - Printable PDF invoice with brand header, item breakdown, and barcode/QR code.

### Module 8: Inventory & Stock Reservation
- **PRD-INV-01 (Stock Controls):**
  - Stock tracked per product variant SKU.
  - Temporary stock reservation (15-minute TTL) during digital payment gateway session. If payment fails or is abandoned, reserved stock is automatically returned to active inventory.
  - Real-time stock movement ledger logging every inbound purchase, sale deduction, cancellation restock, and manual damage adjustment.
  - Low-stock visual warning triggers when inventory drops below threshold (e.g., $\le 5$ units).

### Module 9: Courier Integration & COD Reconciliation
- **PRD-LOG-01 (Courier Integration):**
  - Direct API connector for major Bangladeshi couriers: **Pathao Courier**, **Steadfast**, and **REDX**.
  - One-click parcel booking directly from the admin order detail screen.
  - Automatic consignment ID and tracking URL generation.
- **PRD-LOG-02 (COD Reconciliation):**
  - Reconciliation ledger comparing:
    - Expected COD amount.
    - Courier collected cash.
    - Courier delivery charge and COD commission fee.
    - Net remittance bank settlement.

### Module 10: Promotions, Discounts & Coupons
- **PRD-PROMO-01 (Coupon Engine):**
  - Coupon types: Fixed BDT discount (e.g., ৳200 OFF), Percentage discount (e.g., 10% OFF up to ৳500), and Free Delivery.
  - Restrictions: Minimum order amount, maximum discount cap, usage limit per customer, validity date ranges.
  - Flash Sale campaign engine with category/product association.

### Module 11: Customer Support & Communication
- **PRD-COMM-01 (Notifications):**
  - Automated transactional SMS notifications: Order Placed, Order Confirmed, Dispatched with Tracking Link, and Delivered.
  - In-app notification center for authenticated users.
- **PRD-COMM-02 (Support Channels):**
  - Direct WhatsApp floating support launcher.
  - Customer ticket submission with order context and admin response thread.

### Module 12: Customer Reviews & Social Proof
- **PRD-REV-01 (Reviews & Ratings):**
  - 1-to-5 star rating system with textual review and customer image uploads.
  - Distinct "Verified Purchase" badge for authenticated buyers of the specific item.
  - Admin moderation panel to approve, reject, or flag spam reviews.

### Module 13: Returns & Refunds
- **PRD-RET-01 (Customer Return Portal):**
  - Self-service return request within 7 days of delivery.
  - Dropdown reason selector (Damaged, Defective, Wrong Size, Not as Described) with photographic upload.
  - Admin review workflow: Accept, Reject, Arrange Courier Pickup, Issue Refund.

### Module 14: Administrative Operations Portal
- **PRD-ADM-01 (Command Dashboard):**
  - High-level business KPIs: Today's Gross Revenue, Total Orders, Pending Confirmations, Low Stock Alerts, Delivered Rate.
  - Visual sales trend chart (Daily, Weekly, Monthly).
  - Quick action fulfillment queue.
- **PRD-ADM-02 (Management Suites):**
  - Orders Suite: Filter by status, courier, payment, date; bulk print labels.
  - Catalog Suite: Product creation wizard, variant SKU builder, media gallery manager.
  - Inventory Suite: Stock movement logs, manual restock/adjustment.
  - Financial Suite: COD settlement audit, gateway payout records.

### Module 15: Multi-Vendor Architecture Foundation
- **PRD-VND-01 (Schema Readiness):**
  - Database schema includes `vendors`, `vendor_orders`, `vendor_settlements`, and `vendor_commissions`.
  - When multi-vendor is activated, a parent order containing products from multiple sellers automatically creates independent `vendor_orders` sub-records for separate fulfillment and commission calculation.
  - Customer experiences single-cart, single-checkout simplicity regardless of multi-vendor backend splitting.
