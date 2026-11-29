# M6 to M9: Promotions, Returns, Engagement, Content, Reporting, Operations, Marketplace, Mobile

Specification: `docs/DATABASE.md` §7, §12 to §14, `docs/API_CONTRACT.md` §6.8 and §6.9, `docs/APP_FLOW.md` §5 and §7.4.

## M6: Promotions (PRM)

| | ID | Task | Size | Done when | Depends | Owner |
|---|---|---|---|---|---|---|
| [x] | PRM-01 | Coupons and admin CRUD | M | Tables per DATABASE §7; types fixed, percentage (with cap), free delivery; scopes by product and category; validity window | CAT-03 | `/admin/coupons` list (filters `q`, `type`, `status`, `is_public`), create, show, update, activate, deactivate, delete only when never used (`COUPON_IN_USE`); `coupons.view` / `coupons.manage`; audited. Also `is_public` and the public `GET /coupons` (API_CONTRACT §5.20). |
| [x] | PRM-02 | `DiscountCalculator` contract | L | Applies a coupon to a quote draft: minimum spend, cap, scope, first-order only, never below zero; each failure has its own error code; unit-tested against a table of cases | PRM-01, CHK-01 | `CouponDiscountCalculator` + pure `CouponRules` (`tests/Unit/Promotions/CouponRulesTest.php`); codes in API_CONTRACT §4; a scoped discount is spread over the eligible lines only. |
| [x] | PRM-03 | Redemption and limits | M | Inside place-order: `used_count` incremented conditionally, per-customer limit counted by phone, redemption row written; cancellation gives the use back; MySQL test: 10 parallel orders on a coupon limited to 3 | PRM-02, CHK-04 | `CouponRedemptions` contract; `CancelOrder` releases inside its transaction (exactly once via `released_at`); `tests/Feature/Promotions/CouponConcurrencyTest.php` (10 orders / limit 3, and 6 carts / one phone / per-customer limit 1). |
| [ ] | PRM-04 | Flash sales | L | `promotions` and `promotion_items`; `PriceResolver` returns the sale price while active; per-variant quantity limit enforced at reservation; `claimed_percent` on product cards; cache invalidated at start and end | CAT-08 | |
| [x] | PRM-05 | Admin coupons screen wired | S | The existing admin coupons page works against the API | PRM-01 | `/admin/coupons` on the API (see FE-11): list with `q`, `type`, `status`, `is_public` filters and server pagination, create and edit (taka to poisha and percent to basis points by string maths), scope by products and categories, activate and deactivate, delete only never-used coupons. Field-level 422 errors, no optimistic updates. |

## M6: Returns (RET)

| | ID | Task | Size | Done when | Depends | Owner |
|---|---|---|---|---|---|---|
| [x] | RET-01 | Return request | M | Customer requests a return for delivered items within the window setting, with quantities not above delivered minus already returned, reason and images. Window length is the owner's decision | ORD-04, FND-09, FND-11 | RET-01 done: customer and guest requests, window, quantity guard under the order lock, images, reasons endpoint |
| [x] | RET-02 | Review and receive | M | Staff approve or reject with a note; arrange pickup; receive with condition per item; sellable units restocked, damaged recorded; state machine per ADR-012 | RET-01, INV-02 | RET-02 done except "arrange pickup" (RET-04 books it): approve, reject, cancel, receive with resellable/damaged per item |
| [x] | RET-03 | Refund from a return | S | Receiving creates a refund request for the returned items' value through Payments; return closes when the refund completes | RET-02, PAY-08 | RET-03 done as an explicit staff step: `POST /admin/returns/{id}/refund` records the refund through Payments and the return closes as `refunded` when it completes |
| [ ] | RET-04 | Reverse pickup booking | M | Book a return parcel with the courier where its API supports it | RET-02, SHP-04 | |

## M6: Engagement (ENG)

| | ID | Task | Size | Done when | Depends | Owner |
|---|---|---|---|---|---|---|
| [x] | ENG-01 | Reviews | M | One review per delivered order item (verified purchase); images; edit within 30 days; public list shows approved only with a rating histogram | ORD-04, FND-09 | API_CONTRACT §5.41. Edit is allowed at any time (no 30-day window); an edit sends an approved review back to pending. "Delivered" = order `completed`. |
| [x] | ENG-02 | Review moderation | S | Approve, reject, hide; product `rating_avg` and `rating_count` recomputed on change | ENG-01 | |
| [x] | ENG-03 | Support tickets | M | Customer and guest (by phone) create tickets with optional order; threaded messages; staff reply, assign, change status; customer notified on reply | NTF-01 | API_CONTRACT §5.42. SMS template `support_reply`. Guests read a ticket by number + phone but cannot reply or attach files. |

## M6: Content (CMS)

| | ID | Task | Size | Done when | Depends | Owner |
|---|---|---|---|---|---|---|
| [x] | CMS-01 | Banners and home sections | M | Admin CRUD with scheduling and ordering; `GET /home` returns everything the home page needs in one cached response | CAT-05, FND-09 | |
| [x] | CMS-02 | Pages | S | About, contact, privacy, terms, return policy, delivery policy, FAQ in both languages; sanitised HTML; `GET /pages/{slug}` | | |
| [x] | CMS-03 | SEO data | S | Meta fields on products, categories and pages returned by the API; sitemap data endpoint for Next.js | CAT-05 | **Reduced scope (2026-11-29):** products carry `meta_title_en/bn` and `meta_description_en/bn`; `GET /sitemap` returns slugs and `updated_at` of active products, categories, brands and published pages (cached 10 minutes). Categories keep their single `meta_title` / `meta_description` (not bilingual yet). |

## M6: Reporting (RPT)

| | ID | Task | Size | Done when | Depends | Owner |
|---|---|---|---|---|---|---|
| [x] | RPT-01 | Dashboard | M | The KPIs in SRS §14.1 from one endpoint, cached for a minute, matching the existing admin dashboard cards | ORD-06 | |
| [x] | RPT-02 | Sales and order reports | M | By day, product, category, payment method, zone; date range; gross, discount, delivery, refunds, net, and margin from `purchase_cost` snapshots | ORD-01 | |
| [x] | RPT-03 | Inventory and COD reports | S | Stock valuation, movement summary; COD expected against collected by courier | INV-05, SHP-08 | |
| [x] | RPT-04 | Exports | S | Any report as CSV, streamed (not queued: chunked, 50,000 rows max, audited), permission `reports.export` | RPT-02 | |

## M7: Operations (OPS)

| | ID | Task | Size | Done when | Depends | Owner |
|---|---|---|---|---|---|---|
| [ ] | OPS-01 | Hosting decision and infrastructure as code | L | Provider and region chosen with the owner; production and staging defined in code; the shape in ARCHITECTURE §11 | | |
| [ ] | OPS-02 | Error tracking and logs | S | Sentry or equivalent for API and Next.js with `request_id` attached; structured JSON logs shipped to one place | | |
| [ ] | OPS-03 | Deployment pipeline | M | Build image, run migrations, zero-downtime reload, queue workers restarted, rollback documented and tried | FND-01, OPS-01 | |
| [ ] | OPS-04 | Backups and restore | M | Daily encrypted MySQL backups plus binary logs; a restore to a scratch instance performed and timed; object storage versioning | OPS-01 | |
| [ ] | OPS-05 | Monitoring and alerts | M | Uptime on `/health`; alerts for queue backlog, failed jobs, payment callback failures, reservation job not running, disk and memory | OPS-01, FND-10 | |
| [ ] | OPS-06 | Load test | M | Scripted browse, cart and checkout traffic against staging; meets SRS §10.1 targets; slow queries indexed; results recorded | CHK-04 | |
| [ ] | OPS-07 | Security review | M | Dependency audit in CI; rate limits reviewed per endpoint; upload validation; secrets rotation procedure; ownership checks tested on every customer endpoint; external penetration test before launch | | |
| [ ] | OPS-08 | Data retention and privacy | S | Retention periods for OTP rows, callback payloads, logs and audit data agreed and enforced by scheduled pruning | | |
| [ ] | OPS-09 | Runbooks | S | What to do when: payments are stuck, a courier API is down, SMS is failing, stock looks wrong, a deploy must be rolled back | | |

## M8: Marketplace (MKT), after launch

| | ID | Task | Size | Done when | Depends | Owner |
|---|---|---|---|---|---|---|
| [ ] | MKT-01 | Vendor registration and verification | L | Application with documents on a private disk; review states; only approved vendors can publish | CAT-01, FND-09 | |
| [ ] | MKT-02 | Vendor guard and scoping | L | Third Sanctum guard; `/vendor/*` routes; every vendor query scoped by `vendor_id` with a test proving one vendor cannot read another's data | MKT-01 | |
| [ ] | MKT-03 | Order splitting | M | Place-order creates one `vendor_orders` row per vendor in the cart and allocates discount and delivery charge; single-vendor behaviour unchanged | CHK-04, MKT-02 | |
| [ ] | MKT-04 | Commission rules | M | Global, category, vendor and product rates; most specific wins; rate frozen on the vendor order | MKT-03 | |
| [ ] | MKT-05 | Vendor settlements | L | Period statement: delivered sales minus commission, refunds and delivery adjustments; approval; payout record; vendor-facing history | MKT-04, SHP-08 | |
| [ ] | MKT-06 | Vendor panel UI | L | Next.js vendor area on the same design system | MKT-02 | |

## M9: Mobile (MOB), parallel from M3

| | ID | Task | Size | Done when | Depends | Owner |
|---|---|---|---|---|---|---|
| [ ] | MOB-01 | App contract additions | S | `X-App-Version` and `X-App-Platform` headers recorded; `GET /app/config` returns minimum supported version, force-update flag and feature flags | | |
| [ ] | MOB-02 | Flutter API client | M | Generated from the OpenAPI document; secure token storage; idempotency keys on order and payment calls | FND-08 | |
| [ ] | MOB-03 | Deep links and payment return | M | Gateway return URLs open the app on the order result screen | PAY-03 | |
