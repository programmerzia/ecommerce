# Application Flows & State Machines (APP_FLOW.md)

**Platform:** Bangladesh E-Commerce & Marketplace  
**Version:** 2.0  
**Status:** Approved for Implementation  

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
