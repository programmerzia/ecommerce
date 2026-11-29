# Bangladesh E-Commerce Strategic Context & Market Landscape

**Document Version:** 2.0  
**Target Market:** Bangladesh (Nationwide)  
**Business Launch Model:** Single-Vendor D2C / Brand Store  
**Growth Horizon:** Scalable Multi-Vendor Marketplace  
**Currency:** Bangladeshi Taka (BDT, ৳)  
**Languages:** Bengali (বাংলা) & English  

---

## 1. Executive Context

Online shopping in Bangladesh has matured from a luxury niche into an essential consumer habit. However, the ecosystem is plagued by severe consumer distrust, counterfeit goods, late delivery, clunky checkout interfaces, and high returns on Cash on Delivery (COD). 

This platform is engineered to become a **market leader** by addressing the specific structural pain points of the Bangladeshi digital commerce ecosystem.

### Key Market Realities

1. **Mobile-First Domination:** Over 92% of digital commerce traffic originates from mobile devices (smartphones running Android on cellular 4G/5G connections). Desktop browsing is primarily used by office workers and administrative teams.
2. **Payment Habits:**
   - **Cash on Delivery (COD)** represents 70% to 80% of nationwide e-commerce volume.
   - **Mobile Financial Services (MFS)**, dominated by **bKash** (~75% MFS share), **Nagad** (~20%), and **Rocket**, account for the vast majority of digital prepaid transactions.
   - Credit/Debit cards (Visa/Mastercard) are concentrated in metropolitan urban centers (Dhaka, Chittagong).
3. **Logistics & Geography:**
   - Bangladesh comprises **8 Divisions, 64 Districts, and 495+ Upazilas/Thanas**.
   - Delivery performance differs sharply between **Inside Dhaka** (same-day or 24-48 hour delivery via Pathao/Steadfast/REDX) and **Outside Dhaka** (3-5 days delivery to district and upazila levels).
   - Return-to-Origin (RTO) rates on COD range from 10% to 25% industry-wide due to customer impulse buying, lack of phone verification, or delayed courier delivery.

---

## 2. Strategic Objectives & Core Value Propositions

| Strategic Pillar | Market Problem | Our Solution |
| :--- | :--- | :--- |
| **Trust & Credibility** | Consumers fear fake products, AI-slop dropshippers, and unresponsive support. | Authentic human-designed interface, transparent verified reviews with photos, clear return policy, real-time order tracking, and instant human WhatsApp/Ticket support. |
| **Frictionless Checkout** | 6-page forms demanding passwords cause 65%+ cart abandonment. | 2-step single-screen guest checkout. Auto-fill district/upazila cascades. Instant mobile number OTP login without forced passwords. |
| **Logistics Automation** | Manual parcel booking leads to delayed dispatch and stock-outs. | Native API integration with Pathao and Steadfast. Automatic consignment ID generation, label printing, and live webhook tracking. |
| **COD Loss Prevention** | Fake orders and uncollected deliveries bleed logistics costs. | Algorithmic customer order verification, SMS OTP confirmation for high-ticket COD orders, and address validation. |
| **Marketplace Evolution** | Rebuilding monolithic stores into marketplaces costs months of downtime. | Single-vendor storefront built on top of a multi-vendor relational schema with independent vendor order splitting and commission ledger ready from Day 1. |

---

## 3. Target User Personas

### Persona 1: The Everyday Shopper (Farhana, 28, Dhaka)
- **Profile:** Private school teacher, shops online via smartphone during commute or evenings.
- **Behavior:** Prefers browsing deals, checks customer reviews thoroughly, pays with bKash if a cashback/discount is available, otherwise picks COD.
- **Frustrations:** Slow loading websites, confusing navigation, hidden delivery fees sprung at the final checkout step.
- **Requirement:** Fast mobile load (<2s), clear delivery charge preview, instant bKash checkout.

### Persona 2: The Semi-Urban Buyer (Tanvir, 34, Bogura Sadar)
- **Profile:** Small business owner outside the capital city.
- **Behavior:** Orders electronics and clothing. Only uses Cash on Delivery. Requires Bangla interface guidance.
- **Frustrations:** Courier parcels sent to wrong upazila branch, merchants refusing to ship outside Dhaka, lack of tracking updates.
- **Requirement:** Full Bengali language support, precise Upazila/Thana selector, automated SMS delivery updates.

### Persona 3: The E-Commerce Store Manager / Admin (Shakil, 30, Operations Lead)
- **Profile:** Manages order fulfillment, courier handover, and daily stock.
- **Behavior:** Works on laptop and desktop. Manages 500+ daily orders across multiple courier partners.
- **Frustrations:** Re-keying addresses into courier portals, reconciling missing COD payments from couriers, inventory mismatches.
- **Requirement:** Streamlined admin dashboard with one-click courier parcel creation, bulk invoice generation, and automated COD settlement reconciliation.

---

## 4. Key Business Rules & Policies

1. **Currency & Precision:** All prices, discounts, delivery fees, and taxes are maintained in **BDT (৳)** using exact decimal calculation (`DECIMAL(12,2)`). Floating point math is strictly forbidden.
2. **Delivery Fee Matrix:**
   - **Inside Dhaka City:** Default ৳60 (Standard 24-48h).
   - **Dhaka Suburbs (Gazipur, Savar, Narayanganj):** Default ৳100.
   - **Outside Dhaka (All other 63 districts):** Default ৳120 to ৳150 based on package weight.
   - **Free Shipping Threshold:** Configurable promotional rule (e.g., free shipping on orders above ৳2,000).
3. **Return & Refund Framework:**
   - 7-day unconditional return for damaged, defective, or incorrect items.
   - Refunds disbursed to original bKash/card account within 3-5 business days upon item warehouse inspection.
4. **COD Limits & Fraud Prevention:**
   - Maximum COD threshold configurable per customer risk score (default limit: ৳15,000).
   - High-value COD orders require phone confirmation or OTP verification before dispatch.

---

## 5. Domain Glossary

One meaning per word. Code, API fields and documents use these terms.

| Term | Meaning |
|---|---|
| **Customer** | A shopper with a verified phone number. Stored in `customers`. Signs in by OTP. |
| **Guest** | A shopper without an account. Has a guest token and a cart; can place orders; tracks them by order number and phone. |
| **Staff** | A back-office user with roles and permissions. Stored in `staff`. Never a customer. |
| **Product** | What a product page shows. Has one or more variants. |
| **Variant** | The unit that has a SKU, a price and stock: a product in one colour, size or storage option. Carts and orders hold variants. |
| **Regular price / selling price** | The struck-through list price and the price charged. Discount percent is derived from the two. |
| **Purchase cost** | What the business paid for the unit. Frozen on the order item so margin reports stay correct. |
| **Poisha** | 1/100 of a taka. All money in code and on the API is an integer number of poisha. |
| **On hand** | Units physically in the warehouse. |
| **Reserved** | Units promised to orders that have not shipped. |
| **Available** | On hand minus reserved. The only number the storefront sells against. |
| **Reservation** | A hold on stock for one order line. Expires in 15 minutes for unpaid online orders; does not expire for COD. |
| **Quote** | The server's calculation of a cart for an address and payment method: lines, discount, delivery charge, tax, total. |
| **Order** | A customer's purchase. Carries frozen copies of everything it needs. |
| **Vendor order** | The part of an order one vendor fulfils. Today every order has exactly one, for the house vendor. |
| **House vendor** | The platform itself as a seller. The only vendor until the marketplace opens. |
| **Display status** | One of the 12 labels a customer sees, derived from the order, payment, shipment and return states. |
| **Payment attempt** | One try at paying an order through a gateway. An order can have several. |
| **Callback** | A message from a payment gateway or courier. Treated as a hint and verified with the provider. |
| **Shipment** | One parcel handed to a courier, with a consignment id. |
| **Consignment id** | The courier's identifier for a parcel. |
| **Delivery zone** | A fee and ETA band: inside Dhaka, Dhaka suburbs, outside Dhaka. |
| **Thana** | A metropolitan police area. Sits at the same level as an upazila in address forms. |
| **COD** | Cash on delivery. The courier collects and remits later. |
| **COD settlement** | A courier's remittance for a period, reconciled parcel by parcel. |
| **RTO** | Return to origin: a parcel that came back undelivered. |
| **Return** | A customer sending back delivered goods. Different from RTO. |
| **Refund** | Money going back to a customer, against a payment. |
| **Idempotency key** | A client-generated id that makes a retried request safe to repeat. |
| **Module** | A self-contained part of the backend under `app/Modules`, owning its tables and rules. |

---

## 6. Decisions the Business Still Owes

From SRS §18. Each has a safe default so development is not blocked, and each blocks the task shown when the real answer is needed.

| # | Decision | Default in the system until decided | Needed by |
|---|---|---|---|
| 1 | Payment provider: an aggregator, direct bKash and Nagad, or both | Fake gateway driver for development | PAY-03 |
| 2 | First courier: Steadfast or Pathao | None; booking is manual | SHP-04 |
| 3 | SMS provider and monthly budget | SMS written to the log | NTF-02 |
| 4 | VAT: are prices VAT-inclusive, and must invoices show it | **Decided as a setting, default inclusive** (2026-11-29): `vat_inclusive` (true: prices contain the VAT, the invoice prints "VAT (included)" and the total does not change; false: VAT added on top), `vat_rate_bp` (0 until the owner sets the rate), `vat_bin` (the seller's BIN on invoices). Each order freezes the mode and rate. | CHK-03, ORD-08 |
| 5 | COD: maximum order value, and above what value an OTP confirmation is required | ৳15,000 limit (CONTEXT §4); confirmation by staff | ORD-07 |
| 6 | Return window and what is returnable | 7 days, damaged, defective or incorrect items | RET-01 |
| 7 | Refund timeline and methods for COD orders | Manual refund recorded by accounts (bKash, Nagad, bank or cash, with the transaction reference; PAY-08 built). The delivery charge is not refunded unless `refund_delivery_charge_on_full_return` is on and the whole order comes back damaged or wrong | PAY-08 |
| 8 | Delivery fees by weight, and the free-delivery threshold | Zone fee only; threshold ৳2,000 as shown on the storefront | SHP-03 |
| 9 | One warehouse or several at launch | One (`MAIN`); the schema supports several | INV-01 |
| 10 | Search engine (ADR-020) | To be chosen | CAT-07 |
| 11 | Hosting provider and region | Developer machines only | OPS-01 |
| 12 | Marketplace commission policy and onboarding rules | Not needed before M8 | MKT-01 |
| 13 | Architect decisions in ADR-008 to ADR-016, ADR-018, ADR-019 | Adopted in the foundation | Review at handover |
