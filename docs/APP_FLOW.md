# Application Flows & State Machines (APP_FLOW.md)

**Platform:** Bangladesh E-Commerce & Marketplace  
**Version:** 3.0  
**Status:** Approved for Implementation  

> **Reading guide.** Sections 1 to 5 are the business-level flows approved with the SRS. Sections 6 to 11 (added 2026-11-26) are how the backend implements them. Where they differ, sections 6 to 11 win, and the difference is recorded in `docs/ARD.md` (ADR-012 for statuses, ADR-013 for stock, ADR-015 for payments).

---

## 1. End-to-End Customer Shopping Journey

```mermaid
flowchart TD
    Start([Visitor Lands on Site]) --> Discovery{Discovery Method}
    
    Discovery -->|Hero / Deals| FlashSale[Flash Sale / Banners]
    Discovery -->|Search Bar| Search[Instant Keyword / SKU Search]
    Discovery -->|Categories| CategoryGrid[Hierarchical Category Catalog]
    
    FlashSale --> PDP[Product Details Page]
    Search --> PDP
    CategoryGrid --> PDP
    
    PDP --> VariantChoice[Select Color / Size / Storage]
    VariantChoice --> StockCheck{In Stock?}
    
    StockCheck -->|No| SoldOutBadge[Show Out of Stock / Notify Me]
    StockCheck -->|Yes| AddCart[Click 'Add to Cart' or 'Buy Now']
    
    AddCart --> Drawer[Slide-Out Cart Drawer Opens]
    Drawer --> CartDecide{User Action}
    
    CartDecide -->|Continue Shopping| Discovery
    CartDecide -->|Apply Coupon| CouponCalc[Validate & Deduct Coupon Discount]
    CouponCalc --> Drawer
    CartDecide -->|Proceed| Checkout[Initiate Checkout]
    
    Checkout --> AuthChoice{User Status}
    AuthChoice -->|Existing Customer| FastLogin[Enter Mobile / Password or OTP]
    AuthChoice -->|New Visitor| GuestFlow[Proceed as Guest]
    
    FastLogin --> Step1Address[Step 1: Delivery Address & District/Upazila]
    GuestFlow --> Step1Address
    
    Step1Address --> ZoneCalc[Calculate Delivery Charge: Inside/Outside Dhaka]
    ZoneCalc --> Step2Pay[Step 2: Choose Payment Method]
    
    Step2Pay --> PayMethodChoice{Method}
    PayMethodChoice -->|COD| PlaceCOD[Place Order as Cash on Delivery]
    PayMethodChoice -->|bKash / Nagad / Card| GatewayRedirect[Initialize Payment Gateway Session]
    
    GatewayRedirect --> PayVerify{Payment Verified?}
    PayVerify -->|Success| OrderSuccess[Show Order Confirmation & Invoice]
    PayVerify -->|Fail / Cancel| PayRetry[Show Failure with Instant Retry Option]
    PayRetry --> Step2Pay
    
    PlaceCOD --> OrderSuccess
    OrderSuccess --> OrderTracking[Track Order Status Live]
```

---

## 2. Order Status Lifecycle State Machine

The order lifecycle maintains strict transactional integrity. Every transition generates an entry in `order_status_history` recording the timestamp, actor (System, Customer, or Admin User), and notes.

```mermaid
stateDiagram-v2
    [*] --> PendingPayment: Online Gateway Selected
    [*] --> PendingConfirmation: COD Selected

    PendingPayment --> Confirmed: Payment Webhook Verified
    PendingPayment --> Cancelled: Payment Timeout (15 min) or Abandoned

    PendingConfirmation --> Confirmed: Admin / OTP Phone Verified
    PendingConfirmation --> Cancelled: Customer Cancelled / Fake Order

    Confirmed --> Processing: Sent to Warehouse for Picking & Packing
    Processing --> ReadyToShip: Packaged, Invoice & Shipping Label Affixed

    ReadyToShip --> Shipped: Handed to Courier (Pathao/Steadfast)
    Shipped --> OutForDelivery: Courier Rider Dispatched to Customer
    
    OutForDelivery --> Delivered: Customer Signs & Pays (if COD)
    OutForDelivery --> DeliveryFailed: Customer Unreachable / Refused

    DeliveryFailed --> ReturnedToMerchant: Parcel Returned to Warehouse
    ReturnedToMerchant --> Cancelled: Restocked into Inventory

    Delivered --> ReturnRequested: Customer Submits Return within 7 Days
    ReturnRequested --> Returned: Return Inspected & Accepted
    ReturnRequested --> Delivered: Return Rejected (Not Damaged/Fake)

    Returned --> Refunded: Refund Disbursed to bKash / Bank
    Refunded --> [*]
    Delivered --> [*]
    Cancelled --> [*]
```

---

## 3. Stock Reservation & Expiration Engine

To prevent overselling of high-demand items during flash sales, the system employs a two-tier stock reservation policy:

```
[ Customer clicks Checkout with Online Payment ]
               |
               ▼
[ Create stock_reservations record with 15-Minute TTL ]
               |
        +------+-------------------------+
        |                                |
        ▼ (Within 15 Mins)               ▼ (After 15 Mins)
[ Payment Webhook 'SUCCESS' ]    [ Timer Expires / Abandoned ]
        |                                |
        ▼                                ▼
[ Convert Reservation to Sold ]   [ Delete stock_reservations ]
[ Deduct permanent inventory ]    [ Stock immediately restored ]
```

---

## 4. Courier Dispatch & COD Settlement Flow

```mermaid
sequenceDiagram
    autonumber
    actor Admin as E-Commerce Admin
    participant OMS as Order Management System
    participant Courier as Courier API (Steadfast/Pathao)
    actor Rider as Courier Rider
    actor Customer as End Customer

    Admin->>OMS: Select Order & Click "Book Courier"
    OMS->>Courier: POST /api/v1/create_order (Name, Address, Upazila, COD Amount)
    Courier-->>OMS: Return Consignment ID & Tracking URL
    OMS->>Admin: Generate Shipping Label & Barcode
    Admin->>Rider: Hand over physical parcel
    Rider->>Courier: Scan parcel as "Picked Up"
    Courier-->>OMS: Webhook: Status -> "In Transit"
    Rider->>Customer: Deliver parcel & collect COD cash (৳)
    Courier-->>OMS: Webhook: Status -> "Delivered"
    Courier->>OMS: Weekly Settlement API (Collected COD - Courier Fees)
    OMS->>Admin: Display Bank Reconciliation Report
```

---

## 5. Multi-Vendor Order Splitting Engine (Future Phase Ready)

```mermaid
flowchart TD
    Cart[Customer Cart: Product A from Vendor 1 + Product B from Vendor 2]
    Cart --> CheckoutSubmit[Customer Completes Single Checkout]
    CheckoutSubmit --> ParentOrder[Create Single Parent Order #ORD-1092]
    
    ParentOrder --> SplitEngine{Marketplace Order Splitter}
    
    SplitEngine --> SubOrder1[Create Vendor Sub-Order #ORD-1092-V1]
    SplitEngine --> SubOrder2[Create Vendor Sub-Order #ORD-1092-V2]
    
    SubOrder1 --> V1Fulfill[Vendor 1 Packs & Dispatches Product A]
    SubOrder2 --> V2Fulfill[Vendor 2 Packs & Dispatches Product B]
    
    V1Fulfill --> Commission1[Compute Platform Commission: e.g. 10%]
    V2Fulfill --> Commission2[Compute Platform Commission: e.g. 12%]
    
    Commission1 --> Ledger1[Post Net Balance to Vendor 1 Settlement Ledger]
    Commission2 --> Ledger2[Post Net Balance to Vendor 2 Settlement Ledger]
```

---

## 6. How a Request Travels Through the Backend

```mermaid
sequenceDiagram
    participant C as Client (Next.js / Flutter)
    participant M as Middleware
    participant R as FormRequest
    participant K as Controller
    participant A as Action
    participant D as MySQL
    participant Q as Queue

    C->>M: HTTPS + JSON (+ Bearer token, Idempotency-Key)
    M->>M: CORS, force JSON, request id, locale, rate limit, auth, permission
    M->>R: validate and authorize
    R->>K: validated input only
    K->>A: one call
    A->>D: DB::transaction { business rules, writes, history row }
    A-->>Q: events and jobs, dispatched after commit
    A->>K: model or DTO
    K->>C: Resource inside the envelope
    Q-->>Q: SMS, courier, search index, notifications
```

A controller never contains a rule. An Action never builds JSON. Anything slow or external happens on the queue.

---

## 7. The Four State Machines (ADR-012)

### 7.1 Order

```mermaid
stateDiagram-v2
    [*] --> pending_payment: placed, online method
    [*] --> pending_confirmation: placed, COD
    pending_payment --> confirmed: payment verified
    pending_payment --> cancelled: unpaid after 15 min, or customer cancels
    pending_confirmation --> confirmed: staff or OTP confirms
    pending_confirmation --> cancelled: customer cancels, or flagged fake
    confirmed --> processing: picking and packing
    confirmed --> cancelled: before dispatch only
    processing --> completed: every shipment delivered or returned
    processing --> cancelled: before dispatch only
    completed --> [*]
    cancelled --> [*]
```

### 7.2 Payment

```mermaid
stateDiagram-v2
    [*] --> pending: COD, collected on delivery
    [*] --> initiated: gateway session created
    initiated --> processing: customer returned, awaiting verification
    initiated --> failed: declined or expired
    initiated --> cancelled: customer backed out
    processing --> paid: provider query confirms id, amount, currency
    processing --> failed
    failed --> initiated: retry creates a new attempt
    pending --> paid: courier delivered and collected
    pending --> cancelled: order cancelled or parcel returned
    paid --> partially_refunded
    paid --> refunded
    partially_refunded --> refunded
```

### 7.3 Shipment

```mermaid
stateDiagram-v2
    [*] --> pending: parcel booked with courier
    pending --> pickup_requested
    pickup_requested --> picked_up
    picked_up --> in_transit
    in_transit --> out_for_delivery
    out_for_delivery --> delivered
    out_for_delivery --> delivery_failed
    delivery_failed --> out_for_delivery: reattempt
    delivery_failed --> returned_to_merchant
    pending --> cancelled: booking cancelled before pickup
    pickup_requested --> cancelled
    pending --> picked_up: courier collects without a pickup request
    picked_up --> out_for_delivery: skip
    picked_up --> delivered: skip
    picked_up --> delivery_failed: skip
    picked_up --> returned_to_merchant: skip
    in_transit --> delivered: skip
    in_transit --> delivery_failed: skip
    in_transit --> returned_to_merchant: skip
```

Stock is deducted at `picked_up`. `returned_to_merchant` restocks the parcel's items and cancels the COD payment. Delivered or returned completes the order once every live shipment of it is one or the other (SHP-07).

The "skip" edges (SHP-11) exist because couriers do not report every scan and staff recording a manual shipment record only what they learn. A parcel never skips the pickup itself, so stock is always deducted at `picked_up`, and it never moves backwards except the reattempt. The map is `Shipping\Support\ShipmentTransitions`. Creating a shipment requires the order to be `confirmed` or `processing` and moves a `confirmed` order to `processing` (a booked parcel means it has been picked and packed). Once a shipment is `picked_up` the order can no longer be cancelled; cancelling an order cancels its shipments not yet picked up.

### 7.4 Return

```mermaid
stateDiagram-v2
    [*] --> requested: customer, within the return window
    requested --> approved
    requested --> rejected
    approved --> pickup_arranged
    pickup_arranged --> received: inspected at warehouse
    approved --> received: customer drops off
    received --> refunded: refund completed
    received --> closed: replacement sent, or inspection failed
    requested --> cancelled: staff withdraw it
    approved --> cancelled
    pickup_arranged --> cancelled
    rejected --> [*]
    cancelled --> [*]
    refunded --> [*]
    closed --> [*]
```

### 7.5 The label the customer sees

The storefront keeps its 12 labels. The API computes `display_status` from the four machines, first match wins:

| # | Condition | `display_status` |
|---|---|---|
| 1 | a refund is completed for the whole order | Refunded |
| 2 | a return is `received` or `refunded` (**changed** with RET-03: a refunded return stays Returned unless the whole payment is refunded) | Returned |
| 3 | a return is `requested`, `approved` or `pickup_arranged` | Return Requested |
| 4 | order `cancelled` | Cancelled |
| 4a | latest shipment `returned_to_merchant` (refused or undeliverable parcel back with us; **added** with SHP-11) | Returned |
| 5 | latest shipment `delivered` | Delivered |
| 6 | latest shipment `out_for_delivery` | Out for Delivery |
| 7 | latest shipment `picked_up`, `in_transit` or `delivery_failed` | Shipped |
| 8 | a shipment exists (`pending`, `pickup_requested`) | Ready to Ship |
| 9 | order `processing` | Processing |
| 10 | order `confirmed` | Confirmed |
| 11 | order `pending_confirmation` | Pending Confirmation |
| 12 | order `pending_payment` | Pending Payment |

---

## 8. Place Order (ADR-014)

```mermaid
sequenceDiagram
    participant C as Client
    participant API as Checkout.PlaceOrder
    participant Cat as Catalog
    participant Pro as Promotions
    participant Geo as Geo
    participant Inv as Inventory
    participant Ord as Orders
    participant Pay as Payments
    participant Q as Queue

    C->>API: POST /checkout/place-order (Idempotency-Key, expected_total)
    Note over API: idempotent middleware: a retry stops here and replays the stored response
    API->>API: BEGIN
    API->>Cat: current price and snapshot for each cart line
    API->>Pro: validate coupon, compute discount (eligible lines only)
    API->>Geo: zone for upazila -> delivery charge, COD allowed?
    API->>API: total == expected_total ?  else 409 CHECKOUT_TOTAL_CHANGED
    API->>Inv: reserve each line, ascending variant id
    Inv-->>API: 409 OUT_OF_STOCK rolls everything back
    API->>Ord: order + items + address snapshot + vendor order + history
    API->>Pro: take the coupon use: UPDATE used_count + 1 WHERE used_count < usage_limit, per-phone limit, redemption row
    Pro-->>API: 422 COUPON_USAGE_LIMIT / COUPON_CUSTOMER_LIMIT rolls everything back
    API->>Pay: payment row (+ first attempt for online methods)
    API->>API: clear cart, COMMIT
    API-->>Q: OrderPlaced (after commit)
    API->>C: 201 order + payment.redirect_url (null for COD)
    Q-->>Q: SMS "order placed", admin alert, COD risk check
```

---

## 9. Online Payment, Including the Unhappy Paths (ADR-015)

```mermaid
sequenceDiagram
    participant C as Customer browser
    participant API as Payments
    participant G as Gateway
    participant Q as payments queue
    participant S as Scheduler

    C->>G: pays on the gateway page (redirect_url)
    par Browser return
        G->>C: redirect to /payments/return/{provider}
        C->>API: return hit
    and Server callback (may be late, duplicated or never arrive)
        G->>API: POST /payments/webhooks/{provider}
    end
    API->>API: INSERT payment_callback_events (unique provider + event_key)
    Note over API: duplicate key -> respond 200, stop
    API-->>Q: ProcessPaymentCallback
    API->>G: 200 OK
    Q->>API: lock payment row
    Q->>G: query transaction (id, amount, currency)
    alt verified and reservation still active
        Q->>API: attempt = paid, payment = paid, order = confirmed, reservation kept
    else verified but reservation expired
        Q->>API: try to reserve again
        Note over Q: success -> confirm.  no stock -> refund automatically, cancel order, tell the customer
    else not verified
        Q->>API: attempt = failed.  Customer may retry: new attempt, same order
    end
    S->>G: every minute: query attempts stuck in initiated/processing > 5 min
    S->>API: every minute: expire unpaid reservations older than 15 min -> order cancelled
```

Gateways differ. An aggregator posts a server notification. bKash direct checkout returns the customer with a payment id and expects a server-side *execute* call. Both fit the `PaymentGateway` contract: `handleReturn` and `handleCallback` normalise what arrived, and `query` is the only thing that can declare a payment paid.

---

## 10. Stock, Step by Step (ADR-013)

| Event | `on_hand` | `reserved` | Ledger row |
|---|---|---|---|
| Stock received (10 units) | +10 | | `purchase +10` |
| Order placed, qty 2 | | +2 | `reserve 2` |
| Unpaid after 15 min, or cancelled before dispatch | | -2 | `release 2` |
| Parcel picked up by courier | -2 | -2 | `sale -2` |
| Parcel returned to merchant, sellable | +2 | | `return +2` |
| Customer return received, 1 sellable 1 damaged | +1 | | `return +1`, `damage 1` (recorded, not restocked) |
| Manual count correction | +/-n | | `adjustment n` with reason and staff id |

Sellable stock is always `on_hand - reserved`. Reservation is one statement:

```sql
UPDATE inventories SET reserved = reserved + ?
WHERE variant_id = ? AND location_id = ? AND on_hand - reserved >= ?;
-- 0 rows affected = OUT_OF_STOCK
```

---

## 11. Customer Sign-In and Guest Journey (ADR-010)

```mermaid
sequenceDiagram
    participant C as Client
    participant API as Identity
    participant SMS as SMS queue

    Note over C: A guest has an X-Guest-Token and a cart from the first add-to-cart
    C->>API: POST /auth/send-otp { phone }
    API->>API: per-phone and per-IP limits, invalidate older codes, store hash
    API-->>SMS: SendSmsJob
    API->>C: 200 { expires_in: 120 }
    C->>API: POST /auth/verify-otp { phone, code }
    API->>API: count attempt, check hash, consume code, find or create customer
    API->>C: 200 { token, customer, is_new_customer }
    C->>API: POST /cart/merge (Bearer token + X-Guest-Token)
    API->>C: merged cart
    Note over API: Past guest orders placed with this verified phone attach to the account
```

Guest checkout skips sign-in entirely: the order stores name and phone, and the guest tracks it with order number plus phone.
