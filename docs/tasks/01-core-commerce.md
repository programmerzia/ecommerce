# M1 to M3: Core Commerce

Specification: `docs/ARCHITECTURE.md` §6 and §7, `docs/DATABASE.md` §5 to §9, `docs/API_CONTRACT.md` §6.2 to §6.5, `docs/APP_FLOW.md` §7, §8, §10.

## M1: Catalog (CAT)

| | ID | Task | Size | Done when | Depends | Owner |
|---|---|---|---|---|---|---|
| [x] | CAT-01 | `vendors` table with the seeded house vendor; finish brands | S | The Catalog module and brand CRUD already exist (generated). Add `logo_path` to brands; `vendors` migration and seeder (one `is_house` row) | | |
| [x] | CAT-02 | Categories | M | Start with `make:module-crud Catalog Category`. Tree with `path` and `depth` maintained on write; `GET /categories` returns the cached active tree; admin CRUD with reorder; a category with products cannot be deleted (the check is a marked placeholder in `DeleteCategory`; CAT-03 switches it on) | CAT-01 | |
| [x] | CAT-03 | Products, variants, attributes | L | Tables per DATABASE §5; every product has at least one variant; SKU unique; `selling_price <= regular_price`; admin create and update in one request with nested variants; price changes audited | CAT-02 | |
| [x] | CAT-04 | Product images | M | Upload, reorder, attach to variant; storefront receives full URLs; old files removed on replace | CAT-03, FND-09 | |
| [x] | CAT-05 | Public product list | L | `GET /products` with every filter and sort in the contract, pagination and `facets`; category filter includes descendants; no N+1 (strict models) | CAT-03 | |
| [x] | CAT-06 | Public product detail | M | `GET /products/{slug}` with variants, attribute matrix, images, availability per variant, rating summary; 404 for draft and archived | CAT-03 | |
| [x] | CAT-07 | Search | L | Scout index of products (names in both languages, SKU, brand, category); `q` on `/products` and `/products/search/suggest`; reindex on product change through a queued job. Scout `database` engine over `products.search_text` (ADR-020 accepted); Meilisearch later by config | CAT-05 | |
| [x] | CAT-08 | `ProductCatalog` contract | M | `variantsForSale(ids)` returns a `VariantSnapshot` DTO per id (ids, SKU, names, variant label, image, effective price, purchase cost, weight, COD allowed, vendor id, sellable flag); used by Cart and Checkout | CAT-03 | |
| [x] | CAT-09 | Demo catalogue seeder | S | A separate seeder loads the products from `frontend/src/data/mock-products.ts`; not called from `DatabaseSeeder` | CAT-03 | |
| [x] | CAT-10 | Bulk import and export | M | CSV import of products and variants as a queued job with a row-level error report; CSV export | CAT-03 | **Built (2026-11-29), synchronous rather than queued:** `GET /admin/products/export` (streamed CSV, UTF-8 BOM) and `POST /admin/products/import` with a dry-run report (create or update by SKU, stock untouched, up to 1000 rows, row-level errors). Add a queue when files outgrow a request. |

## M2: Inventory (INV)

| | ID | Task | Size | Done when | Depends | Owner |
|---|---|---|---|---|---|---|
| [x] | INV-01 | Locations and stock counters | M | `inventory_locations` (one `MAIN` seeded), `inventories` with the check constraint; a counter row is created with each variant; removing a variant with stock on hand or reserved is refused | CAT-03 | |
| [x] | INV-02 | `StockLedger` contract | L | `reserve`, `release`, `commit`, `restock`, `adjust` as conditional single-statement updates plus a `stock_movements` row in one transaction; multi-line reserve in ascending variant id; `OUT_OF_STOCK` carries `available` | INV-01 | |
| [x] | INV-03 | Concurrency tests | M | On MySQL: 20 parallel reservations for 5 units yield exactly 5 successes; `reserved` never exceeds `on_hand`; ledger sums equal the counters | INV-02 | |
| [x] | INV-04 | Reservation expiry | S | Scheduled every minute: active reservations past `expires_at` are released and their unpaid order is cancelled through the Orders contract | INV-02, ORD-02 | |
| [x] | INV-05 | Admin inventory | M | List with on hand, reserved, available, low-stock filter; stock receive and manual adjustment with reason (permission `inventory.adjust`, audited); movement history per variant | INV-02 | |
| [x] | INV-06 | Low-stock and out-of-stock alerts | S | Event when available crosses the threshold; in-app alert to inventory managers; variant `in_stock` flag reflected in the search index | INV-02 | **Reduced scope (2026-11-29):** the store-wide setting `low_stock_default_threshold` (default 5) applies to variants without their own threshold, in the stock list, `?low_stock=1`, the dashboard and the product list `stock` filter; plus the all-variant ledger, bulk adjust and CSV stock import. **Not built:** the threshold-crossing event, the in-app alert to inventory managers and the search-index flag. Keep this task open as INV-06b for those. |

## M2: Cart and Wishlist (CRT)

| | ID | Task | Size | Done when | Depends | Owner |
|---|---|---|---|---|---|---|
| [x] | CRT-01 | Cart tables and resolution | M | Cart found or created from the customer token or `X-Guest-Token` (stored hashed); `CartReader` contract | CAT-08 | |
| [x] | CRT-02 | Cart endpoints | M | Add, update, remove, clear; every response is the full repriced cart; quantity clamped to available stock with `quantity_adjusted`; `price_changed` flagged; inactive variants removed with a notice | CRT-01, INV-02 | |
| [x] | CRT-03 | Merge on sign-in | S | `POST /cart/merge` sums quantities, clamps to stock, deletes the guest cart; safe to call twice | CRT-02 | |
| [x] | CRT-04 | Coupon on cart | S | Apply and remove; discount shown in cart totals through the Promotions contract. Until PRM-02 exists, a null calculator returns zero | CRT-02 | Real coupons since PRM-02: the cart's `coupon` has `error_code` and `free_delivery`; a coupon that stops applying is reported there, never failing the cart. |
| [x] | CRT-05 | Wishlist | S | List, add, remove; unique per customer and product | CAT-03 | |
| [x] | CRT-06 | Abandoned cart cleanup | S | Guest carts idle 30 days deleted daily | CRT-01 | |

## M3: Checkout (CHK)

| | ID | Task | Size | Done when | Depends | Owner |
|---|---|---|---|---|---|---|
| [x] | CHK-01 | Quote builder | L | One class builds the quote from cart, upazila and payment method: lines, subtotal, discount, delivery charge, tax, grand total, ETA. Pure and unit-tested with a table of cases including the storefront's existing `cart-order-logic` cases | CRT-02 | |
| [x] | CHK-02 | `POST /checkout/calculate` and `GET /payment/methods` | M | Returns the quote; lists methods with a reason when COD is unavailable (zone, order value above the COD limit setting, product flag) | CHK-01, FND-11 | |
| [x] | CHK-03 | Tax lines | S | `tax_total` and per-item `tax_amount` computed from a setting; zero until the owner decides VAT treatment | CHK-01 | |
| [x] | CHK-04 | `POST /checkout/place-order` | L | Exactly the sequence in APP_FLOW §8, one transaction, `idempotent` middleware, `CHECKOUT_TOTAL_CHANGED` on mismatch, `OrderPlaced` after commit. Tests: guest COD, signed-in COD, out of stock rolls back everything, replay returns the same order, two parallel buyers for the last unit (MySQL) | CHK-01, INV-02, ORD-01 | |
| [ ] | CHK-05 | Optional account creation at guest checkout | S | `create_account: true` sends an OTP after the order instead of blocking it | CHK-04 | |

## M3: Orders (ORD)

| | ID | Task | Size | Done when | Depends | Owner |
|---|---|---|---|---|---|---|
| [x] | ORD-01 | Order tables and creation | L | Tables per DATABASE §9; order number generator (random, unique, non-sequential); snapshots of items and address (the item image file is copied to an order-owned path, because Catalog deletes image files when a product image is removed); one vendor order per order; totals invariant asserted in a test | CAT-08 | |
| [x] | ORD-02 | `OrderLifecycle` | M | Transition map per ADR-012; `transition()` updates with `WHERE status = from`, writes history with actor; illegal moves throw `INVALID_STATUS_TRANSITION`; unit test covers every pair | ORD-01 | |
| [x] | ORD-03 | `display_status` and timeline | S | The table in APP_FLOW §7.5 as one tested function; timeline built from history | ORD-02 | |
| [x] | ORD-04 | Customer order endpoints | M | List, detail (owner only, 404 otherwise), `POST /orders/track` with throttling and one generic failure | ORD-03 | |
| [x] | ORD-05 | Cancellation | M | Customer and admin cancel before dispatch; releases reservations; emits `OrderCancelled` (Payments refunds if paid); idempotent | ORD-02, INV-02 | |
| [x] | ORD-06 | Admin order endpoints | L | List with every filter; detail with history, notes, payment, shipments; confirm, process transitions (`ready` has no order status: it is derived from the shipment, SHP-); notes; all audited | ORD-02 | |
| [x] | ORD-07 | COD confirmation and risk check | M | On `OrderPlaced` for COD: score from phone history (cancelled and returned ratio), blocklist, order value against the COD limit; high risk requires OTP confirmation by the customer or manual staff confirmation; decision recorded on the order | ORD-06, FND-11 | |
| [ ] | ORD-07b | COD risk: history scoring and OTP confirmation | M | The rest of ORD-07: score from phone history (cancelled and returned ratio) and OTP confirmation by the customer for high-risk orders. **Built under ORD-07 (reduced scope, 2026-11-27):** the phone blocklist (`PHONE_BLOCKED` at place-order), the `cod_review_threshold` value check, the decision on the order and the manual review flag | ORD-07, SHP-08 | |
| [ ] | ORD-08 | Invoice PDF | M | Generated on a queue, stored, served by signed URL; brand header, items, totals, order barcode; Bangla renders correctly | ORD-01, FND-09 | |
| [x] | ORD-09 | Attach guest orders on sign-in | S | After OTP verification, orders with the same phone and no customer are linked | ORD-01 | |
| [ ] | ORD-10 | Stale order queues | S | Admin filters and a daily digest: COD orders unconfirmed for 24 hours, confirmed orders not shipped in 48 hours | ORD-06 | |
