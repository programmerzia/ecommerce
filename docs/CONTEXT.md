# Bangladesh E-Commerce Strategic Context & Market Landscape

**Document Version:** 1.0  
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
