# Demo store (php artisan demo:seed)

`php artisan demo:seed` (run in `backend/`) loads a complete, believable store called Vivacom Shop so every screen has something to click: 66 products in 8 categories, 13 brands, two demo staff accounts, 12 customers, and 45 orders spread over 45 days in every state, with shipments, payments, returns, refunds, reviews and support tickets.

- Safe to run twice: nothing is duplicated (the second run takes about two seconds).
- Refuses to run when `APP_ENV=production` unless you pass `--force`.
- Everything with state is built through the application's own endpoints and Actions (the clock is set to the time each step "happened"), so stock, ledgers, order history, payments, reports and customer notifications agree with each other.
- Nothing is really sent: the SMS gateway is switched to the log driver for the run, and queued jobs run inline (no worker needed).
- Takes about 30 seconds on a local MySQL.

## Product photos

The seeder uses real photos when it finds them in `backend/storage/app/demo-photos/<product-slug>/` (`1.jpg`, `2.jpg` ...; jpg, png or webp; up to four per product; another folder can be set with `DEMO_PHOTOS_DIR`). The folder is not in git: copy it to the server (for example with `scp -r`) before running the command, and delete it afterwards if you like, since the photos are copied into the media store. A product without a folder gets drawn placeholder cards.

## Sign-in

**Admin panel** (`/admin`), password for the demo staff accounts: the value of `DEMO_STAFF_PASSWORD` (default `abc123AB`). The command prints the password it used.

| Email | Role | Good for |
|---|---|---|
| `manager@demo.test` | admin | everything except staff and role management |
| `orders@demo.test` | order-manager | confirm, process, cancel, returns |
| `admin@example.com` | super-admin | the account created at install (its own password) |

**Storefront.** Sign in with a phone number and OTP. The OTP is always `123456` on the demo server (this needs `OTP_FIXED_CODE=123456` and `APP_ENV` set to `local` or `testing`; the fixed code is ignored in production).

| Phone | Name | Notes |
|---|---|---|
| 01712345678 | Rahim Uddin | inside Dhaka, many orders, a ticket |
| 01700000002 | Fatema Akter | inside Dhaka |
| 01700000003 | Tanvir Ahmed | inside Dhaka |
| 01700000004 | Nusrat Jahan | inside Dhaka |
| 01700000005 | Mehedi Hasan | inside Dhaka |
| 01700000006 | Sadia Islam | inside Dhaka |
| 01700000007 | Imran Hossain | Dhaka suburbs (Savar), two addresses |
| 01700000008 | Rumana Khanam | Dhaka suburbs (Gazipur) |
| 01700000009 | Arif Chowdhury | Dhaka suburbs (Narayanganj) |
| 01700000010 | Tasnim Sultana | outside Dhaka (Chattogram), two addresses |
| 01700000011 | Kamrul Hasan | outside Dhaka (Sylhet) |
| 01700000012 | Shirin Begum | blocked customer: sign-in works but the account is blocked |

Guests placed orders with 01700000101 to 01700000106 (use Track order with an order number and one of these phones). The phone 01700000199 is on the blocklist: checking out with it is refused. Any other new number can sign up with OTP 123456.

## What to try

**Storefront**
1. Home: hero banners, promo banners, category grid, featured, hot deals, new arrivals, per-category rows, best sellers. Switch language to see Bangla.
2. Browse a category, filter by brand and price, search ("galaxy", "shirt"). Open a product: variants (colour, storage, size), gallery, rating and reviews, bilingual text. A few products are out of stock or low stock.
3. Add to cart, apply coupons `WELCOME200` (first order), `EID10`, `FREESHIP`, `SMART15` (smartphones). `OLDDEAL20` is expired and is refused.
4. Check out as a guest and as a signed-in customer; pick an address in each delivery zone and watch the delivery charge change. COD above the review threshold (৳10,000) is flagged for review.
5. Account: orders in every state with the timeline, cancel a pending order, request a return on a delivered order (within 7 days), write a review, saved addresses, notifications inbox, support tickets, wishlist.
6. Track order (phone + order number), Offers page, About / Terms / Privacy / Return policy / Shipping / FAQ / Contact pages.

**Admin panel**
1. Dashboard and Reports (sales, products, categories, brands, customers, COD, coupons, inventory): 45 days of history.
2. Orders: pending confirmation, needs review (clear it or confirm), confirmed, processing, shipped, out for delivery, delivered, delivery failed, returned to merchant, cancelled by customer and by staff. Confirm, process, book a manual shipment (courier and consignment id), move it through picked up, in transit, out for delivery, delivered (COD collected).
3. Shipments and COD: parcels in each state, unsettled COD.
4. Returns: one each of requested, approved, received, refunded (bKash reference) and rejected. Approve, receive, refund.
5. Reviews: two are pending (approve, reject, reply); one approved review has a seller reply.
6. Support: open, pending customer and resolved tickets, from a guest and from customers, with a staff reply and an internal note.
7. Catalogue: categories, brands, products with variants and images, SEO fields, featured flag, bulk actions, import and export.
8. Inventory: stock levels, movements ledger (opening stock, reservations, sales, returns), adjust stock, low stock list.
9. Coupons, banners, home sections, pages, settings (store details, VAT 5% inclusive, COD limit, return window), SMS settings, staff and roles, blocked phones, customers (block and unblock).

Notes: the three delivery zone prices are set to ৳60, ৳100 and ৳120 by the command. The SMS text of every notification is written to `backend/storage/logs/laravel.log`, not sent.
