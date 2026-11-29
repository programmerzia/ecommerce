# M4 to M5: Integrations

Specification: `docs/ARD.md` ADR-015 and ADR-019, `docs/DATABASE.md` §10, §11, §13, `docs/API_CONTRACT.md` §6.6 and §6.7, `docs/APP_FLOW.md` §4, §7.2, §7.3, §9.

Before starting any provider task, read that provider's current API documentation. Provider flows change, and nothing in this repository has been verified against a live sandbox yet.

## M4: Payments (PAY)

| | ID | Task | Size | Done when | Depends | Owner |
|---|---|---|---|---|---|---|
| [x] | PAY-01 | Tables, `PaymentGateway` contract, COD driver | M | Tables per DATABASE §10; contract with `initiate`, `handleReturn`, `handleCallback`, `query`, `refund`; COD driver creates a `pending` payment; payment state machine with history | ORD-01 | |
| [ ] | PAY-02 | Fake gateway driver | S | A driver for local and test use with a page that lets the developer choose success, failure, cancel, late success, duplicate callback. Disabled in production by configuration and by a test | PAY-01 | |
| [ ] | PAY-03 | First real provider driver | L | Sandbox flow end to end: initiate, redirect, return, server notification, `query` verification of id, amount and currency. **Status:** OneCodeSoft and SSL Wireless drivers, admin-configured (API_CONTRACT §5.18a); retries only timeouts and 5xx; OTP uses the same gateway (not routed through `Notify`) | PAY-01 | |
| [ ] | PAY-04 | Callback inbox and processing job | M | Raw payload stored with unique `(provider, event_key)`, 200 returned, job on the `payments` queue locks the payment and verifies; duplicate callbacks change nothing (test sends the same callback 5 times in parallel on MySQL) | PAY-01 | |
| [ ] | PAY-05 | Confirmation effects | M | `PaymentConfirmed` moves the order to `confirmed` and keeps the reservation; `PaymentFailed` leaves the order payable; late success re-reserves or auto-refunds and cancels (ADR-015 rule 6) | PAY-04, INV-02, ORD-02 | |
| [ ] | PAY-06 | Reconciliation sweep | S | Scheduled every minute: attempts in `initiated` or `processing` older than 5 minutes are queried and resolved | PAY-03 | |
| [ ] | PAY-07 | Retry and status endpoints | S | `POST /payments/{id}/retry` creates a new attempt on the same order; `GET /payments/{id}/status` for the return page | PAY-03 | |
| [x] | PAY-08 | Refunds | L | Admin creates a refund (full or partial, never above the paid amount, enforced under a row lock); provider refund where supported, manual recording otherwise; states and audit; `RefundCompleted` event | PAY-03 | Manual refunds (COD) complete at once; gateway path (`original`) pending -> completed/failed through a queued job; counter by conditional update; `RefundCompleted` |
| [x] | PAY-09 | COD collection | S | `ShipmentDelivered` marks the COD payment `paid`; `ShipmentReturned` marks it `cancelled` | PAY-01, SHP-06 | |
| [ ] | PAY-10 | Admin payments list and gateway payout report | M | Filter by method, status, date; export | PAY-01 | |
| [ ] | PAY-11 | Second provider (direct bKash or Nagad) | L | Same test suite as PAY-03 passes with the new driver; provider selectable per method by configuration | PAY-03 | |

## M5: Shipping (SHP)

| | ID | Task | Size | Done when | Depends | Owner |
|---|---|---|---|---|---|---|
| [x] | SHP-01 | Tables, `CourierGateway` contract, shipment state machine | M | Tables per DATABASE §11; contract with `createParcel`, `cancelParcel`, `track`, `mapStatus`; transitions per ADR-012 with tracking events | ORD-01 | |
| [ ] | SHP-02 | Courier area mapping | M | `courier_areas` filled for the first courier from its area API; every active upazila mapped or explicitly marked unserviceable; an admin screen to fix gaps; operations sign off | SHP-01 | |
| [x] | SHP-03 | Delivery fee rules | M | Weight tiers per zone and the free-delivery threshold feed the checkout quote; `/delivery/calculate` gains optional cart context without breaking its current shape | CHK-01, FND-11 | **Reduced scope (2026-11-29):** each zone exposes and accepts `base_fee`, `cod_available`, `eta_min_days` / `eta_max_days` and `is_active` (a PATCH judges a half-sent estimate against the stored half); the store-wide `free_delivery_threshold` setting stays the only free-delivery rule. **Not built:** weight tiers (`delivery_rate_rules` stays empty), a per-zone free-delivery override, cart context on `/delivery/calculate`. Keep this task open as SHP-03b for those. |
| [ ] | SHP-04 | First courier driver | L | Sandbox: book a parcel with COD amount, receive consignment id and tracking URL, cancel, track. Blocked on the owner's courier choice | SHP-01, SHP-02 | |
| [ ] | SHP-05 | Booking endpoint and label | M | `POST /admin/orders/{id}/shipments` (idempotent) books on the `couriers` queue and reports failure clearly; PDF label with barcode | SHP-04 | |
| [ ] | SHP-06 | Status sync | M | Webhook inbox plus a polling fallback every 15 minutes for shipments not updated recently; courier statuses mapped to ours; events `ShipmentDispatched`, `ShipmentDelivered`, `ShipmentReturned`; stock committed at pickup and restocked on return to merchant | SHP-04, INV-02 | |
| [x] | SHP-07 | Order completion | S | When every shipment of an order is delivered or returned, the order becomes `completed` | SHP-06 | |
| [ ] | SHP-08 | COD settlement and reconciliation | L | Import a courier statement (CSV), match rows to shipments, compute expected, collected, charges and difference per shipment, flag mismatches, mark settled; report per APP_FLOW §4 | SHP-06 | |
| [ ] | SHP-09 | Second courier | M | Same contract tests pass; courier chosen per order in the admin | SHP-04 | |
| [x] | SHP-10 | Bulk actions | S | Book and print labels for many orders in one queued batch | SHP-05 | **Built as the status half (2026-11-29):** `GET /admin/shipments` (filters, counts per status, COD-unsettled) and `POST /admin/shipments/bulk` (pickup-requested, picked-up, in-transit, out-for-delivery through `TransitionShipment`, per-item results). Booking and labels for many orders wait for SHP-05. |
| [x] | SHP-11 | Manual shipment (launch path) | M | A `manual` courier driver: staff book the parcel in the courier's own panel, then record courier name, consignment id and tracking URL on the order and move the shipment through its states by hand (picked up, delivered, returned); the same events fire, so stock commit, COD collection and order completion work without a courier API | SHP-01, INV-02 | |

## M5: Notifications (NTF)

| | ID | Task | Size | Done when | Depends | Owner |
|---|---|---|---|---|---|---|
| [x] | NTF-01 | Module, templates, delivery log | M | `notification_templates` (event, channel, Bangla and English body with placeholders), `notification_logs`; one `Notify` entry point that picks the customer's locale and queues per channel | | |
| [x] | NTF-02 | Real SMS driver | M | A driver for the chosen Bangladeshi provider behind `SmsGateway`; delivery status and cost logged; Unicode Bangla messages handled; OTP now goes through `Notify`. Blocked on the owner's provider choice | NTF-01 | |
| [~] | NTF-03 | Order lifecycle messages | M | Listeners for order placed, confirmed, dispatched with tracking link, out for delivery, delivered, cancelled, refund processed; each queued after commit; no duplicate message on a replayed event. **Status:** order placed, confirmed and cancelled and shipment dispatched (with tracking link), out for delivery, delivered and returned are live; refund processed is not started (waits for PAY-05 refund events) | NTF-01, ORD-02 | |
| [x] | NTF-04 | In-app notification inbox | S | `/notifications` list and mark read | NTF-01 | |
| [~] | NTF-05 | SMS budget guard | S | Daily send cap per phone and global cap from settings; alert to admins when 80 percent is used. **Status:** master switch and global daily cap (OTP exempt) are live; per-phone cap and the 80 percent alert are not | NTF-02 | |
| [ ] | NTF-06 | Email channel | S | Order confirmation and invoice by email when the customer has one | NTF-01, ORD-08 | |
| [ ] | NTF-07 | Push notifications | M | `device_tokens`, `POST /devices`, Firebase Cloud Messaging driver, same events as SMS | NTF-01, MOB-01 | |
