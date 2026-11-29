# Database Design (DATABASE.md)

**Engine:** MySQL 8.4, InnoDB, `utf8mb4_unicode_ci`, server time zone UTC.
**Status:** Tables marked **built** exist as migrations and are covered by tests. Tables marked **planned** are the agreed design for the module that will own them; the developer building the module writes the migration and may add columns, but must not change the keys, money rules or ownership described here without updating this file and the ADRs.

---

## 1. Conventions

| Topic | Rule |
|---|---|
| Ownership | Every table belongs to one module. Only that module writes to it. Its migration lives in `app/Modules/<Module>/Database/Migrations/`. |
| Migration names | `YYYY_MM_DD_HHMMSS_<verb>_<module>_<thing>.php`. Timestamps decide order across modules, so a table must be created after the tables it references. |
| Primary keys | `BIGINT UNSIGNED` auto-increment, except reference data that keeps its source ids (geo). |
| Public ids | Customer-owned records add `public_id CHAR(26)` (ULID, unique) and use it in URLs and JSON (`HasPublicId`). |
| Money | `DECIMAL(12,2)`, cast with `MoneyCast`. Never `FLOAT`/`DOUBLE` (a test fails the build). |
| Percentages | `INT UNSIGNED` basis points (10% = 1000). |
| Quantities | `INT UNSIGNED`. Stock counters are never negative; guard with conditional updates, not with application checks. |
| Status columns | `VARCHAR(30)` holding a snake_case value backed by a PHP enum. Not MySQL `ENUM`, which needs a table rebuild to extend. |
| Languages | `name_en`, `name_bn` (and `description_*`) columns on the entity. No translation tables (ADR-018). |
| Time | `TIMESTAMP` in UTC. `created_at`/`updated_at` everywhere except append-only tables, which have `created_at` only. |
| Soft deletes | Only where a row is referenced by history and must disappear from listings: customers, staff, products, variants, categories, brands, coupons. Never on financial tables. |
| Foreign keys | Always declared. `RESTRICT` on delete for anything financial, orders or stock. `CASCADE` only for pure children (cart items, images). |
| Snapshots | Orders copy everything they need (names, SKU, prices, address). A past order never joins to a live product or address to render. |
| Append-only | `stock_movements`, `order_status_history`, `payment_callback_events`, `audit_logs`, `shipment_tracking_events`: insert only, no update, no delete. |
| Indexes | Every foreign key, every status column used in a list filter (usually composite with `created_at`), every lookup key. |

---

## 2. Platform (built)

| Table | Purpose | Key columns |
|---|---|---|
| `idempotency_keys` | Stored responses for retried POSTs | `scope` (hash of caller + method + path), `key`, `request_hash`, `status_code`, `response_body`, `completed_at`. Unique `(scope, key)`. Pruned after 2 days. |
| `audit_logs` | Who changed what | `actor_type/id`, `action`, `subject_type/id`, `old_values`, `new_values` (JSON), `ip`, `user_agent`, `request_id`. Append-only. |
| `settings` | **Built** (task FND-11). Typed key-value store, read through `App\Platform\Settings\Settings` | `key` unique, `value` TEXT (integer poisha for money, `0`/`1` for bool, JSON text for json), `type` (`int`, `bool`, `string`, `money`, `json`), timestamps. A row exists only once a key is changed; otherwise the default in `SettingDefinitions` applies. Cached forever, forgotten on write; every change audited (`setting.updated`, old and new value). |
| `uploads` | **Built** (task FND-09). One row per stored image, model `App\Platform\Media\Upload` | `public_id` (ULID, unique), `disk`, `path` (unique, `{purpose}/{yyyy}/{mm}/{ulid}.{ext}`), `mime`, `size` (bytes), `width`, `height`, `purpose` (product, brand, category, banner, review, return), `uploader_type/id` (morph, nullable), `attached_at` (null until a module calls `Media::attach`), timestamps. Index `(attached_at, created_at)`. Stored images are scaled down to `MEDIA_MAX_EDGE` (2000 px) on the long edge, with a thumbnail (`MEDIA_THUMBNAIL_EDGE`, 400 px) at `{ulid}_thumb.{ext}` next to the file (`Media::thumbnailPath`); `width`/`height` describe the stored image. Rows unattached for 24h are pruned hourly with their file and thumbnail. |
| `personal_access_tokens` | Sanctum tokens for customers and staff | `tokenable_type/id`, `token` (hashed), `abilities`, `expires_at`. |
| `roles`, `permissions`, `model_has_roles`, `model_has_permissions`, `role_has_permissions` | spatie/laravel-permission, guard `staff` | Seeded from `Identity/Support/Permissions.php`. |
| `jobs`, `job_batches`, `failed_jobs`, `cache`, `cache_locks` | Laravel defaults. Redis is used at runtime; `failed_jobs` is the dead-letter record. | |

## 3. Geo (built)

| Table | Purpose | Key columns |
|---|---|---|
| `delivery_zones` | Fee and ETA bands | `code` (unique: `inside_dhaka`, `dhaka_suburbs`, `outside_dhaka`), `name_en`, `name_bn`, `base_fee` DECIMAL, `eta_min_days`, `eta_max_days`, `cod_available`, `is_active`. |
| `divisions` | 8 rows | `id` (source id), `name_en`, `name_bn`. |
| `districts` | 64 rows | `id`, `division_id` FK, names, `delivery_zone_id` FK (the district default). |
| `upazilas` | 525 rows: 495 upazilas plus 30 Dhaka metropolitan thanas | `id`, `district_id` FK, names, `type` (`upazila`/`thana`), `delivery_zone_id` FK nullable (overrides the district), `is_active`. |

Zone resolution: the upazila's zone if set, otherwise its district's. Seeded: Dhaka metropolitan thanas are `inside_dhaka` (৳60); the rest of Dhaka district, Gazipur and Narayanganj are `dhaka_suburbs` (৳100); everything else is `outside_dhaka` (৳120). Admins change fees through the API and each change is audited.

The Dhaka thana list is a starting set of 30; completing it and adding other metropolitan thanas is task FND-13. Mapping every upazila to each courier's own area ids is task SHP-02.

## 4. Identity

| Table | Status | Purpose | Key columns |
|---|---|---|---|
| `customers` | built | Shoppers | `public_id`, `phone` CHAR(13) unique (`8801XXXXXXXXX`), `name`, `email` unique nullable, `password` nullable (unused), `phone_verified_at`, `locale`, `status` (`active`/`blocked`), `last_login_at`, soft deletes. |
| `staff` | built | Back-office users | `name`, `email` unique, `phone`, `password`, `is_active`, `last_login_at`, soft deletes. |
| `otp_challenges` | built | One row per code sent | `phone`, `purpose`, `code_hash`, `attempts`, `expires_at`, `consumed_at`, `ip`. Index `(phone, purpose, consumed_at)`. |
| `password_reset_tokens` | built | Staff password reset | Laravel default. |
| `customer_addresses` | **built** (FND-04) | Saved delivery addresses (max 10 per customer, exactly one `is_default` kept by a transaction that locks the customer row) | `public_id`, `customer_id` FK (cascade), `label` (`home`, `office`, `other`), `recipient_name`, `phone` (canonical 8801XXXXXXXXX), `division_id`, `district_id`, `upazila_id` FKs (restrict; names are read from Geo, never copied), `address_line` (500), `landmark` (255, nullable), `is_default`. Index `(customer_id, is_default)`. |

## 5. Catalog (built: CAT-01 to CAT-04)

| Table | Purpose | Key columns and rules |
|---|---|---|
| `brands` | **Built** (CAT-01) | `slug` unique, `name_en`, `name_bn`, `logo_path`, `is_active`, soft deletes. Delete refused (`BRAND_HAS_PRODUCTS`) while a live product uses it. |
| `categories` | **Built** (CAT-02). Tree | `parent_id` self FK nullable (restrict), `slug` unique, `name_en`, `name_bn`, `image_path`, `banner_path`, `sort_order` (unsigned), `is_active`, `meta_title`, `meta_description`, `depth` (0 = top level), `path` (ids from the root including the row itself, e.g. `1/14/52`; descendants are `path LIKE '1/14/%'`), soft deletes. `path` and `depth` are written only by `CategoryTreeWriter`, never from a request. Index on `path`. Delete refused (`CATEGORY_HAS_PRODUCTS`) while a live product (any status) lists it, as primary or additional. |
| `vendors` | **Built** (CAT-01) | One seeded house row (`is_house`), ADR-016. |
| `products` | **Built** (CAT-03). The thing shown on a product page | `vendor_id` FK NOT NULL restrict (house vendor, set by `CreateProduct`, never from a request), `brand_id` FK nullable restrict, `category_id` FK restrict (primary category), `slug` unique, `name_en`, `name_bn`, `short_description_en/bn` (500), `description_en/bn` (TEXT), `status` VARCHAR(30) (`draft`/`active`/`archived`, enum `ProductStatus`, default `draft`), `is_featured`, `cod_allowed` (default true), `weight_grams` nullable, `min_price` / `max_price` DECIMAL(12,2) nullable, `rating_avg` DECIMAL(3,2), `rating_count`, `sold_count`, `meta_title_en`, `meta_title_bn` (255), `meta_description_en`, `meta_description_bn` (500) (migration `2026_11_29_210000`: the old `meta_title` / `meta_description` became the English columns, the Bangla twins are new), `search_text` TEXT nullable (CAT-07: names in both languages, brand, categories and live-variant SKUs as one string, written only by `ProductSearchText`; FULLTEXT index `products_search_text_fulltext`, default parser), `published_at` (set the first time the status becomes `active`), timestamps, soft deletes. Indexes `(status, published_at)` (newest), `(status, min_price)` (price filter and sort), `(status, is_featured)`, `(brand_id, status)`, and for the list sorts (CAT-05) `(status, is_featured, sold_count)` (popular), `(status, sold_count)` (best selling), `(status, rating_avg, rating_count)` (rating). |
| `product_categories` | **Built** (CAT-03). Every category a product is listed in | `(product_id, category_id)` primary key, index `(category_id, product_id)`. Holds the primary category **and** the additional ones (changed from "extra categories only"), so "in category X or its descendants" is one join: `product_categories` to `categories` where `id = X or path LIKE 'X-path/%'` (`Product::inCategoryTree()`). `product_id` cascade, `category_id` restrict. |
| `product_images` | **Built** (CAT-04) | `product_id` FK cascade, `variant_id` FK nullable (null on delete; set to null when the variant is removed), `path` unique (an `uploads.path` with purpose `product`; one image row per file, so deleting an image never deletes a file another row uses), `alt_en`, `alt_bn`, `sort_order`. Index `(product_id, sort_order)`. The image with the lowest `sort_order` is the primary one: there is no flag that could disagree. |
| `attributes` | **Built** (CAT-03). Variant axes: Color, Size, Storage | `code` unique (`^[a-z][a-z0-9_]*$`), `name_en`, `name_bn`, `display_type` (`text`/`swatch`). Hard delete, refused while any variant (removed ones included) uses one of its values. |
| `attribute_values` | **Built** (CAT-03). Red, XL, 256GB | `attribute_id` FK cascade, `value_en`, `value_bn`, `swatch_hex` CHAR(7) nullable, `sort_order`. Unique `(attribute_id, value_en)`. Hard delete, refused (`ATTRIBUTE_IN_USE`) while any variant uses it. |
| `product_variants` | **Built** (CAT-03). The thing that is priced, stocked and sold | `product_id` FK restrict, `sku` VARCHAR(64) unique, `regular_price`, `selling_price`, `purchase_cost` (DECIMAL(12,2); `purchase_cost` nullable = not recorded), `weight_grams` nullable (overrides the product), `is_default`, `is_active`, `sort_order` (position in the admin request), `combination_key` (sorted attribute value ids, e.g. `3-17`; `''` without options), timestamps, soft deletes. Generated (stored) `live_combination_key` = `combination_key` while not deleted, `live_default` = 1 while default and not deleted. See the invariants below. |
| `variant_attribute_values` | **Built** (CAT-03). Which values make up a variant | `(variant_id, attribute_value_id)` primary key, index `attribute_value_id`. `variant_id` cascade, `attribute_value_id` restrict. |

**Variant invariants.** Checked by `ProductWriter` inside the create/update transaction (field-level `VALIDATION_FAILED` errors), and by MySQL where it can:

| Invariant | Database backstop |
|---|---|
| A product has at least one live variant; a product without options has exactly one | (Action only) |
| `0 <= selling_price <= regular_price`, `purchase_cost >= 0` | `CHECK` constraints `product_variants_price_check`, `product_variants_cost_check` |
| SKU unique across every variant ever created, removed ones included, compared case-insensitively: a SKU in order history is never reused | unique `sku` (collation is case-insensitive) |
| One value per attribute per variant; all variants of a product use the same attributes; no two live variants of a product share a combination | unique `(product_id, live_combination_key)` |
| Exactly one live default variant | unique `(product_id, live_default)` |

Removing a variant is a soft delete, refused with `VARIANT_HAS_STOCK` while it has stock on hand (§6): its row, SKU and attribute values stay for order items and stock history; its images stay in the product gallery with `variant_id` null. Deleting a product is a soft delete too; its variants, images and files are kept.

`min_price` / `max_price` are the selling-price range of the live, active variants (null when none), recomputed by `ProductWriter` on every variant write; the public list (CAT-05) filters and sorts on them. Flash-sale prices (Promotions) are not reflected there.

The storefront's fixed `color`/`size`/`storage` fields become rows here. `discountPercent` is derived from the two prices, never stored (whole percent, rounded down). Changing `regular_price`, `selling_price` or `purchase_cost` of an existing variant writes one `product_variant.price_changed` audit row per variant with the old and new values (SRS §14.3); product create and update write `product.created` / `product.updated` with every variant's prices.

## 6. Inventory (built: INV-01 to INV-03)

Owned by the Inventory module; written only by `DatabaseStockLedger` (the `StockLedger` contract). Migration `2026_11_27_140000_create_inventory_tables.php`.

| Table | Purpose | Key columns and rules |
|---|---|---|
| `inventory_locations` | **Built.** Warehouses | `code` VARCHAR(30) unique, `name`, `address` nullable, `is_active`. One row, `MAIN`, seeded by `InventoryLocationSeeder` (called from `DatabaseSeeder`, idempotent); the ledger also creates it on first write if it was never seeded. Every ledger call works on `MAIN` today. |
| `inventories` | **Built.** The counters | `variant_id` FK restrict, `location_id` FK restrict, `on_hand` INT UNSIGNED, `reserved` INT UNSIGNED (both default 0), `low_stock_threshold` INT UNSIGNED nullable (null = the store-wide setting `low_stock_default_threshold`, default 5; INV-06 reduced), timestamps. Unique `(variant_id, location_id)`. `CHECK inventories_reserved_check (reserved <= on_hand)`; with the unsigned columns that is `0 <= reserved <= on_hand`, enforced by MySQL whatever the code does. One row per variant: created (0/0) in the product write transaction when Catalog creates a variant (`Catalog\Events\VariantCreated` -> `CreateStockCounter`), lazily by `restock`/`adjust`, and by `php artisan inventory:backfill-counters` for older variants. A missing row means 0 available. Rows of removed variants are kept. |
| `stock_reservations` | **Built.** Stock held for a reference | `reference_type` VARCHAR(40) + `reference_id` VARCHAR(64) (e.g. `order` + the order's public id; **changed** from `order_id`/`order_item_id` FKs: Orders does not exist yet, and place-order reserves before the order row is written, APP_FLOW §8), `variant_id` FK restrict, `location_id` FK restrict, `quantity` INT UNSIGNED (`CHECK > 0`), `status` VARCHAR(30) (`active`/`committed`/`released`/`expired`, enum `ReservationStatus`), `expires_at` nullable (null = COD, no expiry), `resolved_at` nullable (when it left `active`), timestamps. Generated `active_flag` = 1 while `active`; unique `(reference_type, reference_id, variant_id, location_id, active_flag)`: a reference holds at most one active reservation per variant. Index `(status, expires_at)` (INV-04 sweep), `variant_id`. |
| `stock_movements` | **Built.** Append-only ledger | `variant_id` FK, `location_id` FK, `type` VARCHAR(30) (`opening`, `purchase`, `reserve`, `release`, `expire` (**added**: a reservation that lapsed, INV-04), `sale`, `return`, `damage`, `adjustment`; enum `StockMovementType`), `on_hand_delta` INT signed and `reserved_delta` INT signed (**changed** from one signed `quantity`: a sale moves both counters, and two deltas make the invariant exact: `SUM(on_hand_delta) = on_hand`, `SUM(reserved_delta) = reserved` per variant and location), `on_hand_after`, `reserved_after`, `reservation_id` FK nullable (reserve, release, sale), `reference_type/id` nullable, `staff_id` FK nullable, `note` VARCHAR(500) (the reason of an adjustment), `created_at` only. Indexes `(variant_id, location_id, id)` (history), `(reference_type, reference_id)`, `(type, created_at)`. |

Available to sell = `on_hand - reserved`. Each ledger write is a conditional single-statement `UPDATE` (affected rows decide; no read-then-write) plus its movement row in one transaction (ADR-013):

| Call | Statement | Movement |
|---|---|---|
| `reserve` | `SET reserved = reserved + q WHERE variant_id = ? AND location_id = ? AND on_hand - reserved >= q`, per line in ascending variant id; then one `stock_reservations` row per line | `reserve`: reserved +q |
| `release` | claim `UPDATE stock_reservations SET status = 'released' WHERE id = ? AND status = 'active'`, then `SET reserved = reserved - q WHERE ... AND reserved >= q` | `release`: reserved -q |
| `expire` | like `release`, claim `... SET status = 'expired' WHERE id = ? AND status = 'active' AND expires_at <= now`, then the same counter update | `expire`: reserved -q |
| `commit` | claim as above with `committed`, then `SET on_hand = on_hand - q, reserved = reserved - q WHERE ... AND reserved >= q AND on_hand >= q` | `sale`: on_hand -q, reserved -q |
| `restock` | `SET on_hand = on_hand + q` | `opening` / `purchase` / `return`: on_hand +q |
| `adjust` | `+n`: `SET on_hand = on_hand + n`; `-n`: `SET on_hand = on_hand - n WHERE ... AND on_hand - reserved >= n` | `adjustment` with `note` and `staff_id`, plus an `inventory.adjusted` audit row |

Removing a variant (Catalog `ProductWriter`) is refused with `VARIANT_HAS_STOCK` while its counter has `on_hand > 0` (reserved stock is part of on hand). The check locks the counter rows (`StockLedger::variantsHoldingStock`) until the product update commits.

## 7. Promotions (built: PRM-01 to PRM-03; flash sales planned)

Owned by the Promotions module. Migration `2026_11_28_200000_create_coupon_tables.php`.

| Table | Purpose | Key columns and rules |
|---|---|---|
| `coupons` | **Built.** Coupon definitions | `code` VARCHAR(40) unique (stored upper case), `name_en`/`name_bn` VARCHAR(150), `description_en`/`description_bn` VARCHAR(500) nullable, `type` VARCHAR(20) (`fixed`, `percentage`, `free_delivery`; enum `CouponType`), `value` DECIMAL(12,2) nullable (fixed only), `value_bps` SMALLINT UNSIGNED nullable (percentage only, 1 to 10000), `max_discount_amount` DECIMAL(12,2) nullable (the percentage cap), `min_order_amount` DECIMAL(12,2) default 0 (compared with the cart subtotal before discount), `usage_limit` INT UNSIGNED nullable (null = unlimited), `usage_limit_per_customer` INT UNSIGNED nullable, `used_count` INT UNSIGNED default 0, `first_order_only`, `is_public` (**added**: listed by `GET /coupons`), `is_active`, `starts_at`/`ends_at` nullable, timestamps. `CHECK coupons_usage_check (usage_limit IS NULL OR used_count <= usage_limit)`. Index `(is_active, is_public, ends_at)`. **Changed:** no soft deletes; only a coupon never used can be deleted (a used one is deactivated), so a real delete loses nothing and frees the code. |
| `coupon_scopes` | **Built.** Product or category restriction | `coupon_id` FK cascade, `scope_type` VARCHAR(20) (`product`/`category`), `scope_id` BIGINT UNSIGNED (no FK: polymorphic). Unique `(coupon_id, scope_type, scope_id)`, index `(scope_type, scope_id)`. No rows = whole cart. A category matches its descendants (through `categories.path`, read via Catalog's `ProductCatalog::categoryIdsForProducts`). |
| `coupon_redemptions` | **Built.** One per order that used a coupon | `coupon_id` FK restrict, `order_id` FK restrict **unique**, `customer_id` FK nullable (null on delete), `phone` CHAR(13) normalised, `discount_amount` DECIMAL(12,2) (the item discount, = `orders.discount_total`), `delivery_discount` DECIMAL(12,2) default 0 (**added**: the fee a free-delivery coupon waived), `released_at` nullable (**added**: set once when the order is cancelled; released rows do not count against the limits), timestamps. Indexes `(coupon_id, phone)`, `(coupon_id, customer_id)`. Per-customer limits count unreleased rows by `phone` or `customer_id`, so guests cannot bypass them. |
| `promotions` | Planned (PRM-04). Flash sales and campaigns | `slug`, names, `type` (`flash_sale`/`campaign`), `starts_at`, `ends_at`, `is_active`. |
| `promotion_items` | Planned (PRM-04). Sale price per variant | `promotion_id`, `variant_id`, `sale_price` DECIMAL, `quantity_limit` nullable, `sold_count`. Unique `(promotion_id, variant_id)`. |

Counter writes are single conditional statements (ADR-013 style), inside the caller's transaction:

| Call | Statement |
|---|---|
| redeem (place-order) | `UPDATE coupons SET used_count = used_count + 1 WHERE code = ? AND is_active = 1 AND (starts_at IS NULL OR starts_at <= now) AND (ends_at IS NULL OR ends_at > now) AND (usage_limit IS NULL OR used_count < usage_limit)`; 0 rows = refused. The row lock holds to the commit, so a locking `SELECT ... FOR UPDATE` count of the person's unreleased redemptions is exact; then `INSERT coupon_redemptions`. |
| release (cancel) | `UPDATE coupon_redemptions SET released_at = now WHERE order_id = ? AND released_at IS NULL`; only when that changed a row: `UPDATE coupons SET used_count = used_count - 1 WHERE id = ? AND used_count > 0`. |

The effective price of a variant is the active flash-sale price if one exists, otherwise `selling_price`; one class (`PriceResolver`) answers that question for Catalog, Cart and Checkout. The free-delivery threshold (৳2,000 on the storefront trust bar) is a setting read by Checkout's quote.

## 8. Cart (built: CRT-01 to CRT-06)

| Table | Purpose | Key columns and rules |
|---|---|---|
| `carts` | One open cart per customer or guest | `customer_id` FK nullable unique (cascade), `guest_token_hash` CHAR(64) nullable unique (sha256 of the `X-Guest-Token`), `coupon_code` VARCHAR(40) nullable, `last_activity_at`, timestamps. CHECK `carts_one_owner`: exactly one of `customer_id` and `guest_token_hash` is set. Index `(customer_id, last_activity_at)` serves the guest prune. |
| `cart_items` | Lines | `cart_id` FK cascade, `variant_id` FK cascade, `quantity` INT UNSIGNED (CHECK > 0), `unit_price_at_add` DECIMAL(12,2), timestamps. Unique `(cart_id, variant_id)`: the add is `INSERT ... ON DUPLICATE KEY UPDATE`, so concurrent adds of one variant make one line. |
| `wishlist_items` | Wishlist | `customer_id` FK cascade, `product_id` FK cascade, `created_at`. Unique `(customer_id, product_id)`. |

The cart never stores totals or stock. Every response reprices each line from Catalog (`ProductCatalog::variantsForSale`) and clamps to `StockLedger::available`; `quantity` in `cart_items` is what the customer asked for, the displayed quantity is `min(asked, available, per-line limit)`, so a restock restores it. A line whose variant became unsellable (inactive, product draft/archived/deleted, variant removed) is deleted while pricing and reported once in `notices`. `unit_price_at_add` is only the baseline for `price_changed`: it is set when the line is added or its quantity is written, never by reads. Merge on login: sum quantities per variant, clamp to stock and the line limit, keep the customer's coupon (adopt the guest's only when the customer has none), delete the guest cart. `cart:prune-guest` (daily) deletes guest carts with `last_activity_at` older than `cart.guest_prune_days` (30); customer carts are never pruned. Limits are in `config/cart.php`: 10 per line, 50 lines, 200 wishlist items.

## 9. Orders (built: ORD-01 to ORD-03)

Owned by the Orders module. Migration `2026_11_27_160000_create_orders_tables.php`. Written only through `Orders\Contracts\OrderWriter` (create), `OrderLifecycle` (status) and `OrderHistory` (rows for the other machines).

| Table | Purpose | Key columns and rules |
|---|---|---|
| `orders` | **Built.** The customer's purchase | `public_id` (ULID, chosen by place-order before the row exists: stock is reserved under it first), `order_number` unique (`ORD-` + 8 random characters from `23456789ABCDEFGHJKMNPQRSTUVWXYZ`, non-sequential, retried on a collision), `idempotency_key_hash` CHAR(64) nullable **unique** (**added**, migration `2026_11_27_180000`: sha256 of the place-order `Idempotency-Key` scoped to its owner, so a retry after a failure that followed the commit finds this order instead of placing another), `customer_id` FK nullable restrict (null = guest), `customer_name`, `customer_phone` CHAR(13) canonical, `customer_email` nullable, `status` VARCHAR(30) (ADR-012, enum `Orders\Contracts\OrderStatus`), `payment_method`, `subtotal`, `discount_total`, `delivery_charge`, `tax_total`, `grand_total` (DECIMAL(12,2)), `tax_inclusive` BOOLEAN default false and `vat_rate_bp` INT UNSIGNED default 0 (**added**, migration `2026_11_29_210000`: the VAT mode and rate of the quote, frozen), `coupon_code` nullable, `delivery_zone_code`, `channel` (`web`/`android`/`ios`, default `web`), `customer_note` VARCHAR(500), `placed_at`, `confirmed_at`, `cancelled_at`, `cancel_reason`, timestamps. Indexes `(status, placed_at)`, `(customer_phone)`, `(customer_id, placed_at)`. **CHECK `orders_totals_check`** (**changed** by `2026_11_29_210000`): `grand_total = subtotal - discount_total + delivery_charge + (tax_inclusive ? 0 : tax_total)` (inclusive VAT is reported, not added), nothing negative, `discount_total <= subtotal`. |
| `order_items` | **Built.** Frozen line items | `order_id` FK, `vendor_order_id` FK, `product_id`, `variant_id` (FKs restrict, for reporting only; never joined to render), `sku`, `name_en`, `name_bn`, `variant_label_en`, `variant_label_bn` (**changed** from one `variant_label`: bilingual rule), `image_path` nullable (an order-owned copy, `orders/{order public id}/{file}`, see below), `quantity`, `unit_price`, `purchase_cost` (nullable = not recorded in Catalog), `discount_amount` (the line's share of the order discount), `tax_amount`, `line_total` (= unit price x quantity, before discount and tax), `returned_quantity` (default 0; units received back through returns, written only through `OrderReturnSource::recordReturned` with `returned_quantity + q <= quantity`), timestamps. **CHECK `order_items_amounts_check`**: `quantity > 0`, `line_total = unit_price * quantity`, `discount_amount <= line_total`, `returned_quantity <= quantity`. |
| `order_addresses` | **Built.** Frozen delivery address | `order_id` unique FK, `recipient_name`, `phone`, `division_id`, `district_id`, `upazila_id` (FKs to Geo, restrict), the three names **in both languages** (`division_name_en/bn`, `district_name_en/bn`, `upazila_name_en/bn`), `address_line`, `landmark`, timestamps. |
| `order_status_history` | **Built.** Append-only | `order_id`, `machine` (`order`/`payment`/`shipment`/`return`), `from_status` (null for the first row of a machine), `to_status`, `actor_type` (`customer`, `staff`, `system`; a guest is `customer` with `actor_id` null), `actor_id`, `note` VARCHAR(500), `created_at` only. Index `(order_id, id)`. Payments writes its rows here through `OrderHistory`; the timeline and `display_status` are built from these rows. |
| `order_notes` | **Built** (written by `POST /admin/orders/{id}/notes`, ORD-06). Internal staff notes, never in a customer response | `order_id`, `staff_id` FK, `body`, timestamps. |
| `order_risk_checks` | **Built** (ORD-07, reduced scope). The COD risk decision, one row per COD order, written by the queued `CheckOrderRisk` listener on `OrderPlaced` | `order_id` FK unique (restrict), `decision` (`clear`/`review`), `reasons` JSON (`cod_value_over_threshold`, `phone_blocklisted`), `order_total` DECIMAL(12,2) and `review_threshold` DECIMAL(12,2) nullable (what was compared, frozen), `reviewed_by` staff FK nullable, `reviewed_at`, `review_note` (500), timestamps. Index `(decision, reviewed_at)`. An order "needs review" while `decision = review`, `reviewed_at` is null and the order is not cancelled or completed. |
| `blocked_phones` | **Built** (ORD-07). Phones refused cash on delivery | `phone` CHAR(13) unique (`8801XXXXXXXXX`), `reason` (500) nullable, `created_by` staff FK nullable (null on delete), timestamps. Checked at place-order through `Orders\Contracts\PhoneBlocklist`. |
| `vendor_orders` | **Built.** The fulfilment unit (ADR-016) | `order_id` FK, `vendor_id` FK NOT NULL, `sub_order_number` unique (`ORD-7K3M9Q2X-1`), `status` (mirrors the order status: `OrderLifecycle` updates both; a vendor-level machine arrives with the marketplace), `subtotal`, `discount_total` (sums of the vendor's items), `delivery_charge` (all on the first vendor order), `tax_total` (**added**), `commission_bps` (0 until commission rules exist), `commission_amount` (0), `net_payable` (= subtotal - discount - commission). Unique `(order_id, vendor_id)`. One row per order today. |

Invariant: `grand_total = subtotal - discount_total + delivery_charge + (tax_inclusive ? 0 : tax_total)` (database CHECK and `OrderWriter`), `subtotal = sum(order_items.line_total)`, `discount_total = sum(discount_amount)`, `tax_total = sum(tax_amount)` (`OrderWriter` refuses a draft that does not add up; asserted in `tests/Feature/Checkout/PlaceOrderTest.php` and `tests/Unit/Checkout/QuoteCalculatorTest.php`).

**Item images.** Catalog deletes an image file when the image is removed, so each order keeps its own copy: `order_items.image_path` is written as `orders/{order public id}/{file name}` in the order transaction, and `CopyOrderItemImages` (run right after commit so the pictures exist when the customer first sees the order; if that fails it is queued and retried; storage may be remote) copies the file and its thumbnail there. If the source is already gone the item's `image_path` is set to null. The copies have no `uploads` row, so the upload prune never touches them.

## 10. Payments (built: PAY-01, COD only)

Owned by the Payments module. Migration `2026_11_27_170000_create_payments_tables.php`. All five tables exist; only `payments` is written today (COD makes no attempt, receives no callback and is refunded manually).

| Table | Purpose | Key columns and rules |
|---|---|---|
| `payments` | **Built.** One per order | `public_id`, `order_id` FK, `method` (`cod`, `bkash`, `nagad`, `card`), `provider` (`cod`, `sslcommerz`, `bkash`, ...), `amount`, `status` (ADR-012, enum `Payments\Contracts\PaymentStatus`), `paid_at`, `refunded_amount` (default 0), timestamps. Indexes `order_id`, `(status, created_at)`, `(method, created_at)`. CHECK `0 <= refunded_amount <= amount`. Status history goes to `order_status_history` with `machine = payment` (through `Orders\Contracts\OrderHistory`), not to a table of its own. |
| `payment_attempts` | **Built** (unused until PAY-03). One per try | `payment_id` FK, `provider`, `provider_reference` (our id sent to the gateway, unique), `provider_transaction_id` nullable, `amount`, `status`, `redirect_url`, `request_payload`, `response_payload` (JSON, secrets stripped), `expires_at`. Unique `(provider, provider_transaction_id)`; index `(status, created_at)` for the reconciliation sweep. |
| `payment_callback_events` | **Built** (unused until PAY-04). Inbox, append-only | `provider`, `event_key`, `payload` JSON, `signature_valid`, `received_at`, `processed_at`, `result`. Unique `(provider, event_key)`. |
| `refunds` | **Built, written** (PAY-08) | `public_id`, `payment_id` FK, `return_id` nullable FK `returns` restrict (**added** by `2026_11_29_210200`), `amount` (CHECK > 0), `method` (**changed**: `original` = through the payment's gateway, or a manual `bkash`, `nagad`, `bank`, `cash`), `reference` VARCHAR(100) nullable (**added**: the bKash / Nagad transaction id, bank reference or receipt), `status` (**changed**: enum `Payments\Contracts\RefundStatus`: `pending` (gateway call outstanding), `completed`, `failed`; a manual refund is `completed` at once), `reason` (the staff note, `note` in JSON), `requested_by`, `approved_by` staff FKs (both the recording staff member today), `completed_at`. |
| `refund_transactions` | **Built, written** (PAY-08). Provider calls for a refund | `refund_id`, `provider` (`manual` for a recorded refund), `provider_refund_id` unique nullable, `amount`, `status`, payloads (`request_payload` of a manual one: `{ method, reference }`). |

Financial rows are never deleted (restrict FKs). `payments.refunded_amount` (completed plus pending refunds) never exceeds `payments.amount`: one conditional `UPDATE ... SET refunded_amount = refunded_amount + :a WHERE status IN ('paid','partially_refunded') AND refunded_amount + :a <= amount` (PAY-08), backed by the CHECK; a failed gateway refund gives its amount back.

## 11. Shipping (built: SHP-01, SHP-11)

Owned by the Shipping module. Migration `2026_11_28_100000_create_shipping_tables.php`. All nine tables exist; `couriers`, `shipments`, `shipment_items` and `shipment_tracking_events` are written today (the `manual` courier); the others are the agreed shape for SHP-02 onward. Shipment status changes only through `Shipping\Actions\TransitionShipment` (compare-and-set, ADR-012); its history also goes to the order's `order_status_history` with `machine = shipment` (through `Orders\Contracts\OrderHistory`).

| Table | Purpose | Key columns and rules |
|---|---|---|
| `couriers` | **Built.** Providers | `code` unique (`manual` seeded by `CouriersSeeder`; later `steadfast`, `pathao`, `redx`), `name`, `is_enabled`, `cod_fee_bps`, `config` JSON (non-secret; credentials come from env). A courier is usable when it is enabled and has a driver in `config/shipping.php`. |
| `courier_areas` | **Built** (unused until SHP-02). Our upazila to the courier's area ids | `courier_id`, `upazila_id` (unsigned int, FK to `upazilas`), `courier_city_id`, `courier_zone_id`, `courier_area_id`. Unique `(courier_id, upazila_id)`. |
| `delivery_rate_rules` | **Built** (unused until SHP-03). Weight tiers on top of the zone fee | `delivery_zone_id`, `min_weight_grams`, `max_weight_grams`, `fee`. |
| `shipments` | **Built.** A parcel | `public_id`, `order_id` FK (**added**: the order's parcels are read by order), `vendor_order_id` FK, `courier_id` FK, `courier_name` (**added**: the display name; for `manual` the real courier staff booked with), `consignment_id` (unique per courier and courier name: **`(courier_id, courier_name, consignment_id)`**, because every manual booking shares the `manual` courier row), `tracking_url`, `status` VARCHAR(30) (ADR-012, enum `Shipping\Contracts\ShipmentStatus`), `cod_amount`, `delivery_fee`, `cod_fee` (DECIMAL(12,2), CHECK `>= 0`; fees 0 until SHP-08), `weight_grams` nullable, `note` (**added**, internal), `booked_at`, `picked_up_at` (**added**), `delivered_at`, `returned_at`, `cancelled_at` (**added**), timestamps. Indexes `order_id`, `vendor_order_id`, `(status, updated_at)` for the status sync. One live (not cancelled) shipment per order is enforced by the booking action, not the schema. |
| `shipment_items` | **Built** | `shipment_id`, `order_item_id` FK, `variant_id` (**added**: the order item's variant, snapshotted so a return restocks without reading Orders), `quantity` (CHECK > 0). Unique `(shipment_id, order_item_id)`. |
| `shipment_tracking_events` | **Built.** Append-only | `shipment_id`, `status`, `courier_status_raw` (null for manual), `message` (internal: the staff note or courier text; never shown to the customer), `occurred_at`, `created_at`. Index `(shipment_id, id)`. |
| `courier_webhook_events` | **Built** (unused until SHP-06). Inbox | Same shape as the payment inbox: `courier`, `event_key`, `payload`, `signature_valid`, `received_at`, `processed_at`, `result`. Unique `(courier, event_key)`. |
| `cod_settlements` | **Built** (unused until SHP-08). A remittance from a courier | `courier_id`, `reference` (unique per courier), `period_start`, `period_end`, `expected_amount`, `collected_amount`, `courier_charges`, `adjustments`, `net_amount`, `status` (`draft`, `reconciled`, `disputed`, `settled`), `settled_at`. |
| `cod_settlement_items` | **Built** (unused until SHP-08). One per shipment in the remittance | `cod_settlement_id`, `shipment_id` unique, `expected`, `collected`, `delivery_fee`, `cod_fee`, `difference`. |

Stock (ADR-013): at `picked_up` the order's reservation is committed (`StockLedger::commit('order', <order public id>)`, `sale` movements); at `returned_to_merchant` every shipment item is restocked (`StockLedger::restock`, `return` movements referenced `shipment` / shipment public id). Both run inside the transition's transaction, after its compare-and-set, so each happens exactly once.

## 12. Returns (built: RET-01 to RET-03)

Owned by the Returns module. Migration `2026_11_29_210100_create_returns_tables.php`. Status changes only through `Returns\Support\ReturnStateMachine` (compare-and-set, ADR-012, APP_FLOW §7.4); history goes to the order's `order_status_history` with `machine = return`.

| Table | Purpose | Key columns |
|---|---|---|
| `returns` | **Built.** A return request | `public_id`, `return_number` unique (`RET-` + 8 characters), `order_id` FK, `order_public_id`, `order_number`, `customer_phone` (**added**: snapshots for links, search and lists), `customer_id` nullable (the order's owner), `status` (enum `Returns\Contracts\ReturnStatus`: ADR-012's seven plus `cancelled`), `refund_method` (`bkash`, `nagad`, `bank`), `refund_account_number`, `refund_account_name`, `refund_bank_name` (**added**: where the customer wants the money), `items_refund_total`, `delivery_refund`, `refund_total` (DECIMAL(12,2), CHECK `refund_total = items_refund_total + delivery_refund`), `review_note`, `reviewed_by` staff FK, `reviewed_at`, `received_by` staff FK, `received_at`, `refunded_at`, `cancelled_at`, timestamps. **Changed:** the reason moved to each item (one return can carry several reasons); `description` and `resolution` dropped (refund only; replacements are not built). Indexes `(status, created_at)`, `order_id`, `(customer_id, created_at)`, `customer_phone`. |
| `return_items` | **Built** | `return_id`, `order_item_id` FK, `variant_id` FK (snapshot, for the restock), `sku`, `name_en/bn`, `variant_label_en/bn` (snapshots), `quantity` (requested), `reason_code` (`damaged`, `defective`, `wrong_item`, `wrong_size`, `not_as_described`), `note`, `resellable_quantity`, `damaged_quantity` (**changed** from `condition` / `restocked`: set at receive; CHECK sum <= quantity), `refund_amount` (estimate at request, final at receive). Unique `(return_id, order_item_id)`. |
| `return_images` | **Built** | `return_id`, `path` (an upload of purpose `return`, attached on create). |

Receiving a return restocks resellable units through `StockLedger::restock` (`return` movement, reference `return` / return public id) and records damaged units through `StockLedger::recordDamage` (**added**: a `damage` movement with no counter change, the quantity in its note), and adds the received units to `order_items.returned_quantity`.

## 13. Engagement, Notifications, CMS

| Table | Module | Key columns |
|---|---|---|
| `product_reviews` | Engagement | **Built** (ENG-01, ENG-02). `public_id`, `product_id` FK (cascade), `customer_id` FK (cascade), `order_item_id` nullable **unique** FK (set = verified purchase, one review per order line; set null if the line is removed), `rating` TINYINT 1-5, `title` (150) nullable, `body` TEXT, `status` (`pending`, `approved`, `rejected`, `hidden`), `moderated_by` staff FK, `moderated_at`, `reply_en`, `reply_bn` (the seller's public reply), `replied_at`, `replied_by` staff FK, timestamps. Indexes `(product_id, status, created_at)`, `(status, created_at)`. `products.rating_avg` / `rating_count` are recomputed from the approved rows on every change. |
| `review_images` | Engagement | **Built**. `review_id` FK (cascade), `path` (an `uploads` row of purpose `review`, claimed with `Media::attach`, deleted with the review or when replaced). |
| `support_tickets` | Engagement | **Built** (ENG-03). `public_id`, `ticket_number` unique (`TKT-` + 8 characters), `customer_id` nullable FK (null = guest), `name`, `phone` (canonical, who to contact; for a customer, their own), `order_id` nullable FK, `subject` (200), `category` (`order`, `payment`, `delivery`, `return`, `product`, `other`), `status` (`open`, `pending_customer`, `resolved`, `closed`), `priority` (`low`, `normal`, `high`, `urgent`), `assigned_to` staff FK, `last_message_at`, `closed_at`, timestamps. Indexes `(status, last_message_at)`, `(customer_id, last_message_at)`, `phone`. |
| `support_messages` | Engagement | **Built**. `ticket_id` FK (cascade), `author_type` (`customer`, also a guest with `author_id` null, or `staff`), `author_id`, `body`, `is_internal` (staff note, never returned to the customer), `attachments` JSON (list of `uploads` paths, purpose `support`), timestamps. |
| `notification_templates` | Notifications | **Built** (NTF-01). `event`, `channel` (`sms` now; `email`, `push`, `in_app` later), `body_en`, `body_bn` with `{placeholders}`, `is_active`. Unique `(event, channel)`. Seven default SMS templates seeded (`NotificationTemplatesSeeder`, never overwrites an edit). |
| `notifications` | Notifications | In-app inbox: `customer_id`, `type`, `title_*`, `body_*`, `data` JSON, `read_at`. |
| `notification_logs` | Notifications | **Built** (NTF-01). `channel`, `recipient` (phone), `customer_id` nullable, `locale`, `event`, rendered `body`, `status` (`queued`, `sent`, `failed`), `driver` nullable (the SMS driver of the last attempt), `provider_message_id`, `cost` DECIMAL(10,4) nullable (provider cost per message, never used in order maths), `error`, `sent_at`, `dedupe_key` nullable **unique** (`<event>:<scope>:<channel>`, e.g. `order.placed:order:42:sms`: a replayed event cannot insert a second row). |
| `customer_notifications` | Notifications | **Built** (NTF-04). Customer inbox: `public_id` ULID, `customer_id`, `type` (the event), `title_en/bn`, `body_en/bn`, `order_public_id` nullable, `read_at`, `dedupe_key` **unique** (`<event>:<scope>:<customer>`), index (`customer_id`, `read_at`, `id`). Pruned after 90 days. |
| `sms_settings` | Platform | **Built** (NTF-02). One row, `id` 1, created on the first admin save: `driver`, `base_url`, `sender_id`, `sid`, `api_token` (text, `Crypt::encryptString`, never serialised or audited), `sending_enabled`, `daily_limit`. Kept apart from `settings` on purpose: the generic settings API lists and caches every key, a secret must not. Until the row exists the `SMS_*` env defaults apply. |
| `device_tokens` | Notifications | `customer_id`, `platform`, `token` unique, `last_seen_at` (Firebase push). |
| `banners` | Cms | **Built** (CMS-01). `placement` (`hero`, `promo`, `strip`), `title_en/bn` (200), `subtitle_en/bn` (300) nullable, `cta_label_en/bn` (80) nullable, `image_desktop_path` (required), `image_mobile_path` nullable (paths of `uploads` rows, purpose `banner`; claimed with `Media::attach`, deleted with the banner or when replaced), `link_url` (500: a site path or an https URL, validated), `sort_order`, `starts_at`/`ends_at` nullable (open ended), `is_active`, timestamps. Index `(placement, is_active, sort_order)`. |
| `home_sections` | Cms | **Built** (CMS-01). `type` (`featured`, `new_arrivals`, `best_selling`, `category_products`, `manual_products`, `category_grid`; later `flash_sale`, `brand_strip`), `title_en/bn`, `config` JSON (per type, normalised on write: `limit`, `category_id`, `product_ids`, `category_ids`), `sort_order`, `starts_at`/`ends_at`, `is_active`, timestamps. Index `(is_active, sort_order)`. |
| `cms_pages` | Cms | **Built** (CMS-02). `slug` unique (100, immutable after create), `title_en/bn` (200), `body_en/bn` MEDIUMTEXT (HTML sanitised on write by `Platform\Support\HtmlSanitizer`), `meta_title`, `meta_description`, `is_published` (default false), timestamps. Seven placeholder rows seeded by `CmsPagesSeeder` (`about`, `contact`, `privacy`, `terms`, `return-policy`, `delivery-policy`, `faq`; published; never overwritten). |

## 14. Marketplace (planned, dormant)

| Table | Purpose | Key columns |
|---|---|---|
| `vendors` | **Built** (CAT-01). Sellers | `public_id`, `slug`, `business_name`, `owner_name`, `phone`, `email`, `status` (`pending`, `under_review`, `approved`, `rejected`, `suspended`), `is_house`. **Created with the Catalog module and seeded (`HouseVendorSeeder`, slug `house`, status `approved`, `business_name` = app name) with the single house vendor** so `products.vendor_id` can be NOT NULL from the first migration. |
| `vendor_users` | Vendor staff | `vendor_id`, login fields. A third guard when the marketplace opens. |
| `vendor_documents` | KYC | `vendor_id`, `type`, `path` (private bucket), `verified_at`. |
| `commission_rules` | | `scope` (`global`, `category`, `vendor`, `product`), `scope_id`, `rate_bps`. Most specific rule wins. The rate is frozen on `vendor_orders.commission_bps` at order time. |
| `vendor_settlements`, `vendor_settlement_items` | Payouts | Period, gross, commission, refunds, delivery adjustments, net, status, approver. |

---

## 15. SRS table names that changed

| SRS §7.2 name | Here | Why |
|---|---|---|
| `users`, `user_profiles` | `customers`, `staff` | ADR-010 |
| `user_addresses` | `customer_addresses` | follows the rename |
| `otp_verifications` | `otp_challenges` | one row per code sent, not per verification |
| `product_translations`, `category_translations` | `name_en`/`name_bn` columns | ADR-018 |
| `product_attributes`, `product_attribute_values` | `attributes`, `attribute_values`, `variant_attribute_values` | values attach to variants |
| `unions` | not created | the storefront and couriers stop at upazila/thana; add when a courier needs it |
| `wishlists` + `wishlist_items` | `wishlist_items` | one wishlist per customer needs no parent row |
| `payment_transactions`, `payment_webhook_logs` | `payment_attempts`, `payment_callback_events` | ADR-015 |
| `stock_adjustments` | `stock_movements` with `type = adjustment` | one ledger |
| `delivery_rates` | `delivery_zones.base_fee` + `delivery_rate_rules` | zone fee plus weight tiers |
| `vendor_order_items` | `order_items.vendor_order_id` | an item belongs to exactly one sub-order |
| `vendor_commissions` | `commission_rules` | it is configuration, not a per-vendor ledger |
| `system_settings`, `business_settings`, `payment_gateways`, `courier_settings`, `tax_rules` | `settings`, `couriers.config`, environment variables | credentials must not live in the database |
