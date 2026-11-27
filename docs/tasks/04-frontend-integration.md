# Frontend Integration (FE)

Switching the existing Next.js storefront and admin from mock data to the API. Method, type changes and an example are in `docs/FRONTEND_INTEGRATION.md`. The UI design does not change in these tasks.

Every task ends the same way: with `NEXT_PUBLIC_API_URL` set, the screens in the task use only the API; the mock import and its `localStorage` key are deleted; `npm test` and `npx tsc --noEmit` pass.

| | ID | Task | Size | Done when | Backend needed | Owner |
|---|---|---|---|---|---|---|
| [x] | FE-01 | Customer sign-in | M | `PhoneLoginModal` sends and verifies a real OTP, shows the resend countdown from `expires_in`, handles `OTP_INVALID` and `OTP_RATE_LIMITED`; `AuthContext` loads the profile on start and clears on 401 | built | |
| [x] | FE-02 | Address form | M | `AddressCascader` uses `locations.*`; delivery fee, ETA and COD availability come from `calculateDelivery`; `Address` carries ids; `data/bangladesh-locations.ts` removed | built | |
| [x] | FE-03 | Admin sign-in and permissions | M | Admin login page; `admin/layout.tsx` redirects when not signed in; sidebar and action buttons filtered with `can()`; the `isAdmin` toggle removed | built | |
| [x] | FE-04 | Catalog | L | Home, listing, search and product pages render from the API in Server Components; filters and sort are query parameters; `mock-products.ts` and `lib/catalog.ts` removed | CAT-05, CAT-06, CAT-07 | |
| [x] | FE-05 | Cart | M | `CartContext` holds the server cart; guest token created once; quantity and price notices shown; merge after sign-in; `cart-calculations.ts` removed | CRT-02, CRT-03 | |
| [x] | FE-06 | Wishlist | S | Server wishlist when signed in; local list for guests synced on sign-in | CRT-05 | |
| [x] | FE-07 | Checkout | L | Summary from `/checkout/calculate`; place-order with one idempotency key per attempt; handles `CHECKOUT_TOTAL_CHANGED` by showing the new total and asking again; handles `OUT_OF_STOCK` per line | CHK-02, CHK-04 | |
| [ ] | FE-08 | Online payment | M | Redirect to the gateway; return page polls payment status; retry on failure; `BkashSimulatorModal` removed | PAY-03, PAY-07 | |
| [ ] | FE-09 | Token in an httpOnly cookie | M | Route handlers and proxy as described in FRONTEND_INTEGRATION §6; no token in `localStorage`; Server Components can make signed-in calls | built | |
| [x] | FE-10 | Orders and tracking | M | Account orders, order detail, order success and track-order pages from the API; stepper driven by `display_status` and `timeline`; `OrderContext` mock removed | ORD-04 | Done: account orders list (paged) and detail, track-order (number and phone, one generic not-found), order-success (receipt for the immediate confirmation, API order for a signed-in customer without one), cancel for customer and guest with `Idempotency-Key`, stepper and timeline from `display_status` and `timeline`; `OrderContext` and the mock orders removed. |
| [ ] | FE-11 | Admin: products, inventory, orders, coupons | L | Each existing admin page lists with server pagination and filters and performs its actions through the API; optimistic updates only where the API confirms | CAT-03, INV-05, ORD-06, PRM-01 | Done so far: products (server pagination and filters, create and edit with variants, images, status, delete) and inventory (receive, adjust, threshold, movement history). Orders (server pagination; filters status, payment status, payment method, zone, dates and search; detail with history, notes and payment; confirm, process, cancel with reason, add note by status and permission; INVALID_STATUS_TRANSITION refreshes) are done; ship and courier actions wait for Shipping. Coupons remain, so this row stays open. |
| [ ] | FE-12 | Admin: courier booking | S | `CourierBookingModal` books a real parcel and shows the consignment id and label link | SHP-05 | `CourierBookingModal` was removed in FE-10 (it wrote to the mock `OrderContext`); rebuild it against the shipments API from git history for the design. `data/mock-couriers.ts` is kept for it. |
| [ ] | FE-13 | Returns and reviews | M | `ReturnRequestModal` and `ProductReviews` use the API, including image upload | RET-01, ENG-01 | `ReturnRequestModal` was removed in FE-10 (it wrote to the mock `OrderContext`) and the account orders page has no return button until this task; rebuild from git history for the design. |
| [ ] | FE-14 | Saved addresses | S | New account page: list, add, edit, default; selectable at checkout | FND-04 | |
| [ ] | FE-15 | Admin: staff, roles, customers, settings, audit log | L | New admin pages on the existing design system | FND-05, FND-11, FND-12 | |
| [ ] | FE-16 | Admin: returns, refunds, reviews, COD settlements, reports | L | New admin pages | RET-02, PAY-08, ENG-02, SHP-08, RPT-01 | |
| [ ] | FE-17 | Support tickets, notifications, content pages | M | Customer ticket pages, notification inbox, CMS-rendered policy pages, home page driven by `/home` | ENG-03, NTF-04, CMS-01, CMS-02 | |
| [x] | FE-18 | Error and loading states | M | One error boundary and toast pattern using `ApiError`; `request_id` shown on unexpected errors; skeletons for every API-backed list | FE-04 | |
| [ ] | FE-19 | End-to-end tests | M | Playwright against staging: guest COD order, signed-in online payment, track order, admin confirm and ship | FE-07, FE-10 | |
