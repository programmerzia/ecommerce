<?php

namespace App\Modules\Orders\Contracts;

use DateTimeInterface;

/**
 * PUBLIC CONTRACT of the Orders module for reports (Reporting, RPT-02..04). Read only, aggregate queries.
 *
 * Every period is `$from` (inclusive) to `$to` (exclusive) as UTC instants; `$offset` is the business timezone's
 * UTC offset such as `+06:00`, used to cut days, weeks and months. "Sales" are booked sales: orders that are not
 * cancelled, by the time they were placed (the rule `OrderStatistics::sales` uses). Money is returned as decimal
 * strings straight from the DECIMAL(12,2) columns (never floats); Reporting wraps them in `Money`.
 */
interface OrderReports
{
    /**
     * One row per bucket that has an order: `bucket` (first day, `Y-m-d`), `orders` (not cancelled), `cancelled`
     * (cancelled, by placed time) and the decimal strings `gross` (subtotal), `discounts`, `delivery`, `tax`, `total` (grand total).
     *
     * @param  'day'|'week'|'month'  $group  weeks start on Monday
     * @return list<array<string, mixed>>
     */
    public function salesSeries(DateTimeInterface $from, DateTimeInterface $to, string $offset, string $group): array;

    /**
     * Sold items from the order item snapshots, per product or per variant. Row: `product_id`, `variant_id`
     * (null per product), `sku` (null per product), `name_en`, `name_bn`, `variant_label_en`/`_bn` (variant only),
     * `units`, `revenue` (line total minus item discount), `cost` (purchase cost x units, items without a recorded
     * cost count 0), `units_without_cost`.
     *
     * @param  'product'|'variant'  $group
     * @param  'units'|'revenue'|'margin'  $sort
     * @param  list<int>|null  $productIds  restrict to these products (null = all)
     * @return list<array<string, mixed>>
     */
    public function productSales(DateTimeInterface $from, DateTimeInterface $to, string $group, ?array $productIds, string $sort, int $limit): array;

    /** Every product that sold in the period (ids), for "no sales" lists. @return list<int> */
    public function soldProductIds(DateTimeInterface $from, DateTimeInterface $to): array;

    /**
     * The sold-items totals per product (same row shape as `productSales` per product, unsorted, no limit), for category and brand roll-ups.
     *
     * @return list<array<string, mixed>>
     */
    public function salesByProduct(DateTimeInterface $from, DateTimeInterface $to): array;

    /**
     * Customer activity of the period, a customer being a phone number (guests included):
     * `orders`, `guest_orders`, `customers`, `new_customers` (first ever order inside the period), `returning_customers`.
     *
     * @return array{orders: int, guest_orders: int, customers: int, new_customers: int, returning_customers: int}
     */
    public function customerSummary(DateTimeInterface $from, DateTimeInterface $to): array;

    /**
     * Customers with orders in the period, best spend first. Row: `phone`, `name`, `is_guest`, `orders`, `spend`
     * (decimal), `first_order_at` (ever, UTC `Y-m-d H:i:s`), `last_order_at` (in the period).
     *
     * @return list<array<string, mixed>>
     */
    public function topCustomers(DateTimeInterface $from, DateTimeInterface $to, int $limit): array;

    /**
     * Same row shape as `topCustomers`, ordered by phone, for exports: the rows after `$afterPhone` (null = from the start).
     *
     * @return list<array<string, mixed>>
     */
    public function customerRows(DateTimeInterface $from, DateTimeInterface $to, ?string $afterPhone, int $limit): array;

    /**
     * Breakdown of the orders placed in the period. Keys: `by_status` (status => count, all orders), `by_payment_method`,
     * `by_zone` (rows `code`, `orders`, `revenue`), `by_district` (rows `district_id`, `name_en`, `name_bn`, `orders`, `revenue`),
     * `cancellation_reasons` (rows `reason`, `count`; orders cancelled in the period), `timings`
     * (`confirmed`, `dispatched`, `delivered`: each `{average_minutes: int|null, orders: int}` from placed time).
     *
     * @return array<string, mixed>
     */
    public function breakdown(DateTimeInterface $from, DateTimeInterface $to): array;

    /**
     * One row per order placed in the period (all statuses) with the delivery address, ordered by id, after `$afterId`.
     * Keys: `id`, `order_number`, `placed_at`, `status`, `customer_name`, `customer_phone`, `customer_email`, `is_guest`, `payment_method`,
     * `zone`, `division`, `district`, `upazila`, `address_line`, `subtotal`, `discount`, `delivery`, `tax`, `total`, `coupon`.
     *
     * @return list<array<string, mixed>>
     */
    public function orderRows(DateTimeInterface $from, DateTimeInterface $to, int $afterId, int $limit): array;

    /**
     * The delivery zone code of each order. @param list<int> $orderIds @return array<int, string>
     */
    public function zonesOf(array $orderIds): array;

    /**
     * The last time each variant sold (not cancelled orders), UTC `Y-m-d H:i:s`; a variant that never sold is absent.
     *
     * @param  list<int>  $variantIds
     * @return array<int, string>
     */
    public function lastSoldAt(array $variantIds): array;
}
