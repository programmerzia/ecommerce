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
| `uploads` | **Built** (task FND-09). One row per stored image, model `App\Platform\Media\Upload` | `public_id` (ULID, unique), `disk`, `path` (unique, `{purpose}/{yyyy}/{mm}/{ulid}.{ext}`), `mime`, `size` (bytes), `width`, `height`, `purpose` (product, brand, category, banner, review, return), `uploader_type/id` (morph, nullable), `attached_at` (null until a module calls `Media::attach`), timestamps. Index `(attached_at, created_at)`. Rows unattached for 24h are pruned hourly with their file. |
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
| `customer_addresses` | planned (FND-04) | Saved delivery addresses | `customer_id` FK, `label`, `recipient_name`, `phone`, `division_id`, `district_id`, `upazila_id` FKs, `address_line`, `landmark`, `is_default`. |

## 5. Catalog (brands, categories and vendors built; the rest planned)

| Table | Purpose | Key columns and rules |
|---|---|---|
| `brands` | **Built** (CAT-01) | `slug` unique, `name_en`, `name_bn`, `logo_path`, `is_active`, soft deletes. |
| `categories` | **Built** (CAT-02). Tree | `parent_id` self FK nullable (restrict), `slug` unique, `name_en`, `name_bn`, `image_path`, `banner_path`, `sort_order` (unsigned), `is_active`, `meta_title`, `meta_description`, `depth` (0 = top level), `path` (ids from the root including the row itself, e.g. `1/14/52`; descendants are `path LIKE '1/14/%'`), soft deletes. `path` and `depth` are written only by `CategoryTreeWriter`, never from a request. Index on `path`. |
| `products` | The thing shown on a product page | `vendor_id` FK NOT NULL (house vendor today), `brand_id` FK nullable, `category_id` FK (primary category), `slug` unique, `name_en`, `name_bn`, `short_description_*`, `description_*`, `status` (`draft`/`active`/`archived`), `is_featured`, `cod_allowed`, `weight_grams`, `rating_avg` DECIMAL(3,2), `rating_count`, `sold_count`, SEO fields, `published_at`, soft deletes. |
| `product_categories` | Extra categories | `(product_id, category_id)` primary key. |
| `product_images` | | `product_id` FK cascade, `variant_id` FK nullable, `path`, `alt_en`, `alt_bn`, `sort_order`. |
| `attributes` | Variant axes: Color, Size, Storage | `code` unique, `name_en`, `name_bn`, `display_type` (`text`/`swatch`). |
| `attribute_values` | Red, XL, 256GB | `attribute_id` FK, `value_en`, `value_bn`, `swatch_hex`, `sort_order`. |
| `product_variants` | The thing that is priced, stocked and sold | `product_id` FK, `sku` unique, `regular_price`, `selling_price`, `purchase_cost` (all DECIMAL), `weight_grams` nullable, `is_default`, `is_active`, soft deletes. Check `selling_price <= regular_price`. A product with no options still has exactly one variant. |
| `variant_attribute_values` | Which values make up a variant | `(variant_id, attribute_value_id)` primary key. |

The storefront's fixed `color`/`size`/`storage` fields become rows here. `discountPercent` is derived from the two prices, never stored. Changing `regular_price`, `selling_price` or `purchase_cost` writes an audit row (SRS §14.3).

## 6. Inventory (planned)

| Table | Purpose | Key columns and rules |
|---|---|---|
| `inventory_locations` | Warehouses | `code` unique, `name`, `address`, `is_active`. Seed one (`MAIN`). |
| `inventories` | The counters | `variant_id` FK, `location_id` FK, `on_hand` INT UNSIGNED, `reserved` INT UNSIGNED, `low_stock_threshold`. Unique `(variant_id, location_id)`. Check `reserved <= on_hand`. |
| `stock_reservations` | Stock held for an order | `order_id` FK, `order_item_id` FK, `variant_id`, `location_id`, `quantity`, `status` (`active`/`committed`/`released`/`expired`), `expires_at` nullable (null = COD, no expiry). Index `(status, expires_at)`. |
| `stock_movements` | Append-only ledger | `variant_id`, `location_id`, `type` (`opening`, `purchase`, `reserve`, `release`, `sale`, `return`, `damage`, `adjustment`), `quantity` signed, `on_hand_after`, `reserved_after`, `reference_type/id`, `staff_id` nullable, `note`. |

Available to sell = `on_hand - reserved`. All four operations are conditional single-statement updates plus a ledger row in one transaction (ADR-013). Manual adjustments need the `inventory.adjust` permission, a reason, and an audit row.

## 7. Promotions (planned)

| Table | Purpose | Key columns and rules |
|---|---|---|
| `coupons` | | `code` unique (stored upper case), `type` (`fixed`, `percentage`, `free_delivery`), `value` DECIMAL (fixed) or `value_bps` INT (percentage), `min_order_amount`, `max_discount_amount` nullable, `usage_limit` nullable, `usage_limit_per_customer` nullable, `used_count`, `first_order_only`, `starts_at`, `ends_at`, `is_active`, descriptions, soft deletes. |
| `coupon_scopes` | Product or category restriction | `coupon_id` FK, `scope_type` (`product`/`category`), `scope_id`. No rows = whole cart. |
| `coupon_redemptions` | One per order that used it | `coupon_id`, `order_id` unique, `customer_id` nullable, `phone`, `discount_amount`. Per-customer limits count by `phone` so guests cannot bypass them. |
| `promotions` | Flash sales and campaigns | `slug`, names, `type` (`flash_sale`/`campaign`), `starts_at`, `ends_at`, `is_active`. |
| `promotion_items` | Sale price per variant | `promotion_id`, `variant_id`, `sale_price` DECIMAL, `quantity_limit` nullable, `sold_count`. Unique `(promotion_id, variant_id)`. |

`used_count` is incremented with `UPDATE ... WHERE used_count < usage_limit` inside the place-order transaction. The effective price of a variant is the active flash-sale price if one exists, otherwise `selling_price`; one class (`PriceResolver`) answers that question for Catalog, Cart and Checkout. The free-delivery threshold (৳2,000 on the storefront trust bar) is a setting read by the discount calculator.

## 8. Cart (planned)

| Table | Purpose | Key columns and rules |
|---|---|---|
| `carts` | One open cart per customer or guest | `customer_id` FK nullable unique, `guest_token_hash` CHAR(64) nullable unique, `coupon_code` nullable, `last_activity_at`. Exactly one of the two owners is set. |
| `cart_items` | | `cart_id` FK cascade, `variant_id` FK, `quantity`, `unit_price_at_add` DECIMAL. Unique `(cart_id, variant_id)`. |
| `wishlist_items` | | `customer_id` FK, `product_id` FK. Unique pair. |

The cart never stores totals. `GET /cart` reprices every line, clamps quantities to available stock, and flags lines whose price changed since they were added. Merge on login: sum quantities per variant, clamp to stock, keep the customer's coupon. Guest carts idle for 30 days are deleted by a scheduled job.

## 9. Orders (planned)

| Table | Purpose | Key columns and rules |
|---|---|---|
| `orders` | The customer's purchase | `public_id`, `order_number` unique (random, non-sequential, e.g. `ORD-7K3M9Q2X`), `customer_id` FK nullable, `customer_name`, `customer_phone`, `customer_email`, `status` (ADR-012), `payment_method`, `subtotal`, `discount_total`, `delivery_charge`, `tax_total`, `grand_total`, `coupon_code`, `delivery_zone_code`, `channel` (`web`/`android`/`ios`), `customer_note`, `placed_at`, `confirmed_at`, `cancelled_at`, `cancel_reason`. Indexes `(status, placed_at)`, `(customer_phone)`, `(customer_id, placed_at)`. |
| `order_items` | Frozen line items | `order_id` FK, `vendor_order_id` FK, `product_id`, `variant_id` (plain references for reporting; never joined to render), `sku`, `name_en`, `name_bn`, `variant_label`, `image_path`, `quantity`, `unit_price`, `purchase_cost`, `discount_amount`, `tax_amount`, `line_total`, `returned_quantity`. |
| `order_addresses` | Frozen delivery address | `order_id` unique FK, `recipient_name`, `phone`, `division_id`, `district_id`, `upazila_id` plus the three names as text, `address_line`, `landmark`. |
| `order_status_history` | Append-only | `order_id`, `machine` (`order`/`payment`/`shipment`/`return`), `from_status`, `to_status`, `actor_type/id` (staff, customer or system), `note`. |
| `order_notes` | Internal staff notes | `order_id`, `staff_id`, `body`. |
| `vendor_orders` | The fulfilment unit (ADR-016) | `order_id` FK, `vendor_id` FK NOT NULL, `sub_order_number` unique (`ORD-7K3M9Q2X-1`), `status`, `subtotal`, `discount_total`, `delivery_charge`, `commission_bps`, `commission_amount`, `net_payable`. One row per order today. |

Invariant checked in a test: `grand_total = subtotal - discount_total + delivery_charge + tax_total`, and `subtotal = sum(order_items.line_total)`.

## 10. Payments (planned)

| Table | Purpose | Key columns and rules |
|---|---|---|
| `payments` | One per order (more only for split payment, not planned) | `public_id`, `order_id` FK, `method` (`cod`, `bkash`, `nagad`, `card`), `provider` (`cod`, `sslcommerz`, `bkash`, ...), `amount`, `status` (ADR-012), `paid_at`, `refunded_amount`. |
| `payment_attempts` | One per try | `payment_id` FK, `provider`, `provider_reference` (our id sent to the gateway, unique), `provider_transaction_id` nullable, `amount`, `status`, `redirect_url`, `request_payload`, `response_payload` (JSON, secrets stripped), `expires_at`. Unique `(provider, provider_transaction_id)`. |
| `payment_callback_events` | Inbox, append-only | `provider`, `event_key`, `payload` JSON, `signature_valid`, `received_at`, `processed_at`, `result`. Unique `(provider, event_key)`. |
| `refunds` | | `public_id`, `payment_id` FK, `return_id` FK nullable, `amount`, `method` (`original`, `bkash_manual`, `bank`, `cash`), `status` (`requested`, `approved`, `processing`, `completed`, `failed`), `reason`, `requested_by`, `approved_by` staff FKs, `completed_at`. |
| `refund_transactions` | Provider calls for a refund | `refund_id`, `provider`, `provider_refund_id` unique, `amount`, `status`, payloads. |

Financial rows are never deleted. `sum(refunds.completed) <= payments.amount` is enforced with a locked read of the payment row.

## 11. Shipping (planned)

| Table | Purpose | Key columns and rules |
|---|---|---|
| `couriers` | Providers | `code` unique (`steadfast`, `pathao`, `redx`), `name`, `is_enabled`, `cod_fee_bps`, `config` JSON (non-secret; credentials come from env). |
| `courier_areas` | Our upazila to the courier's area ids | `courier_id`, `upazila_id`, `courier_city_id`, `courier_zone_id`, `courier_area_id`. Unique `(courier_id, upazila_id)`. |
| `delivery_rate_rules` | Weight tiers on top of the zone fee | `delivery_zone_id`, `min_weight_grams`, `max_weight_grams`, `fee`. |
| `shipments` | A parcel | `public_id`, `vendor_order_id` FK, `courier_id` FK, `consignment_id` unique per courier, `tracking_url`, `status` (ADR-012), `cod_amount`, `delivery_fee`, `cod_fee`, `weight_grams`, `booked_at`, `delivered_at`, `returned_at`. |
| `shipment_items` | | `shipment_id`, `order_item_id`, `quantity`. |
| `shipment_tracking_events` | Append-only | `shipment_id`, `status`, `courier_status_raw`, `message`, `occurred_at`. |
| `courier_webhook_events` | Inbox | Same shape as the payment inbox. |
| `cod_settlements` | A remittance from a courier | `courier_id`, `reference`, `period_start`, `period_end`, `expected_amount`, `collected_amount`, `courier_charges`, `adjustments`, `net_amount`, `status` (`draft`, `reconciled`, `disputed`, `settled`), `settled_at`. |
| `cod_settlement_items` | One per shipment in the remittance | `cod_settlement_id`, `shipment_id` unique, `expected`, `collected`, `delivery_fee`, `cod_fee`, `difference`. |

## 12. Returns (planned)

| Table | Purpose | Key columns |
|---|---|---|
| `returns` | A return request | `public_id`, `return_number`, `order_id` FK, `customer_id` nullable, `status` (ADR-012), `reason_code` (`damaged`, `defective`, `wrong_item`, `wrong_size`, `not_as_described`), `description`, `resolution` (`refund`/`replacement`), `reviewed_by` staff FK, `review_note`, `received_at`. |
| `return_items` | | `return_id`, `order_item_id`, `quantity`, `condition` (`sellable`/`damaged`), `restocked`. |
| `return_images` | | `return_id`, `path`. |

Receiving a return restocks sellable units through `StockLedger::restock` and records damaged units as a `damage` movement.

## 13. Engagement, Notifications, CMS (planned)

| Table | Module | Key columns |
|---|---|---|
| `product_reviews` | Engagement | `product_id`, `customer_id`, `order_item_id` nullable unique (set = verified purchase), `rating` TINYINT 1-5, `title`, `body`, `status` (`pending`, `approved`, `rejected`, `hidden`), `moderated_by`. |
| `review_images` | Engagement | `review_id`, `path`. |
| `support_tickets` | Engagement | `public_id`, `ticket_number`, `customer_id` nullable, `phone`, `order_id` nullable, `subject`, `category`, `status` (`open`, `pending_customer`, `resolved`, `closed`), `assigned_to` staff FK. |
| `support_messages` | Engagement | `ticket_id`, `author_type/id`, `body`, `attachments` JSON. |
| `notification_templates` | Notifications | `event`, `channel` (`sms`, `email`, `push`, `in_app`), `body_en`, `body_bn`, `is_active`. Unique `(event, channel)`. |
| `notifications` | Notifications | In-app inbox: `customer_id`, `type`, `title_*`, `body_*`, `data` JSON, `read_at`. |
| `notification_logs` | Notifications | `channel`, `recipient`, `event`, `status` (`queued`, `sent`, `failed`), `provider_message_id`, `error`, `cost`. |
| `device_tokens` | Notifications | `customer_id`, `platform`, `token` unique, `last_seen_at` (Firebase push). |
| `banners` | Cms | `placement`, `image_desktop_path`, `image_mobile_path`, `link_url`, titles, `sort_order`, `starts_at`, `ends_at`, `is_active`. |
| `home_sections` | Cms | `type` (`featured`, `flash_sale`, `category_grid`, `brand_strip`, ...), `title_*`, `config` JSON, `sort_order`, `is_active`. |
| `cms_pages` | Cms | `slug` unique, `title_*`, `body_*`, SEO fields, `is_published`. |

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
