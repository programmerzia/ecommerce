# Backend Delivery Roadmap (ROADMAP.md)

**Written:** 2026-11-26
**Scope:** everything between the foundation that exists today and a production launch of the single-vendor store. Marketplace activation and the Flutter apps follow.

The frontend mockup was finished before the backend, so the order differs from SRS §12: the backend is built module by module, and each milestone ends by switching the matching screens of the existing Next.js app from mock data to the API. Task lists are in `docs/tasks/`.

---

## Milestones

| # | Milestone | Outcome a person can see | Backend tasks | Frontend tasks |
|---|---|---|---|---|
| M0 | **Foundation** (done, with follow-ups) | Sign in with phone OTP; address cascade and delivery fee from the API; staff login with permissions | FND | FE-01, FE-02, FE-03 |
| M1 | **Catalog** | Real products, categories, search and filters on the storefront; products managed in the admin | CAT | FE-04, FE-11 (products) |
| M2 | **Inventory and Cart** | Stock is real; the cart lives on the server and follows the customer across devices | INV, CRT | FE-05, FE-06, FE-11 (inventory) |
| M3 | **Checkout and Orders, COD only** | A guest places a COD order; staff confirm it; the customer tracks it. First end-to-end sale. | CHK, ORD | FE-07, FE-10, FE-11 (orders) |
| M4 | **Online payments** | Pay by card, bKash or Nagad; failed payments can be retried; refunds | PAY | FE-08 |
| M5 | **Shipping and notifications** | One-click courier booking, live tracking, SMS at each step, COD reconciliation | SHP, NTF | FE-12 |
| M6 | **Promotions, returns, reviews, support, content, reports** | Coupons and flash sales; returns and refunds; reviews; tickets; editable home page; dashboard | PRM, RET, ENG, CMS, RPT | FE-13 onward |
| M7 | **Production readiness** | Load-tested, monitored, backed up, deployed | OPS | FE-09 |
| M8 | **Marketplace** (after launch) | Vendors register, sell and are settled | MKT | vendor panel |
| M9 | **Mobile apps** (parallel from M3) | Flutter Android and iOS on the same API | MOB | |

M3 is the first point at which the business can take a real order. M3 through M5 satisfy every "Critical" acceptance criterion in SRS §15 except the mobile apps.

---

## Dependencies

```
M0 ──> M1 ──> M2 ──> M3 ──┬──> M4 ──┐
                          ├──> M5 ──┼──> M7 ──> launch ──> M8
                          └──> M6 ──┘
                    M3 ──────────────────────> M9 (mobile, parallel)
```

After M3, the three tracks M4, M5 and M6 touch different modules and can be built by different developers at the same time. Within M6, promotions, returns, engagement, CMS and reporting are also independent of each other.

---

## Solo build order (decided 2026-11-26)

There is one developer. The milestones above stay as the map; this section is the order the work is actually done in. It supersedes the staffing table below.

**Rules**

1. Build in vertical slices: a backend task and the frontend task that uses it are finished together, so every stage ends with something clickable.
2. Launch on COD with manual courier booking. Online payments and courier APIs are both blocked on provider choices and sandbox credentials, and neither is needed to take a real order. They come straight after launch.
3. Full test rigour only where money or stock moves (INV-02, INV-03, CHK-01, CHK-04, ORD-02, coupons, later payments). Everything else gets the generator's tests plus the cases in its "Done when".
4. Nothing is built for a second vendor, a second provider or mobile until the store is live.

**Stage 0: Prepare**
Commit the foundation. FND-01 (CI), FND-11 (settings), FND-09 (uploads on the local disk; S3 at deployment).

**Stage 1: Catalog** (storefront shows real products)
CAT-01, CAT-02, CAT-03, CAT-04, CAT-09, CAT-08, CAT-05, CAT-06, then CAT-07 on Scout's `database` engine (a search server is swapped in later only if measured as needed; ADR-020).
Frontend: FE-01, FE-02, FE-03, FE-04, FE-11 (products), FE-18.

**Stage 2: Stock and cart**
INV-01, INV-02, INV-03, INV-05, CRT-01, CRT-02, CRT-03, CRT-05, CRT-06.
Frontend: FE-05, FE-06, FE-11 (inventory).

**Stage 3: First order** (guest COD order, staff confirm, customer tracks)
ORD-01, ORD-02, ORD-03, PAY-01 (COD driver only), CHK-01, CHK-02, CHK-03, CHK-04, ORD-04, ORD-05, ORD-06, INV-04, ORD-09.
Frontend: FE-07, FE-10, FE-11 (orders).

**Stage 4: Launch minimum**
- Shipping: SHP-01, SHP-11 (manual shipment), SHP-07, PAY-09.
- Messages: NTF-01, NTF-02 (needs the SMS provider), NTF-03.
- Coupons: PRM-01, PRM-02, PRM-03, CRT-04, PRM-05.
- Content and admin: CMS-01, CMS-02, RPT-01, FND-03, FND-05, FND-12, ORD-07 (value limit and blocklist only).
- Frontend: FE-09, FE-12 (manual form), FE-15 (staff and settings only), FE-17 (pages and home only), FE-19.
- Operations: OPS-01, FND-14, OPS-02, OPS-03, OPS-04, OPS-05, OPS-06, OPS-07.

**Launch: COD store.**

**Stage 5: After launch, in this order**
1. Online payments: PAY-02, PAY-04, PAY-03, PAY-05, PAY-06, PAY-07, PAY-08, PAY-10, FE-08.
2. Courier API: SHP-02, SHP-04, SHP-05, SHP-06, SHP-08, SHP-03.
3. Returns and reviews: RET-01 to RET-03, ENG-01, ENG-02, FE-13, FE-16.
4. The rest as the business asks: PRM-04, ENG-03, RPT-02 to RPT-04, CMS-03, FND-04, FE-14, ORD-08, ORD-10, INV-06, CAT-10, NTF-04 to NTF-06, FND-06 to FND-08, FND-13, CHK-05, OPS-08, OPS-09.

**Not planned until the store is live and stable:** MKT (marketplace), MOB (mobile), PAY-11, SHP-09, SHP-10, NTF-07, RET-04.

**Owner decisions and when they block**

| Decision | Blocks | Needed by |
|---|---|---|
| SMS provider | NTF-02: real OTP and order messages | Start of stage 4 (apply during stage 1; approval of a masked sender id takes time) |
| Hosting provider | OPS-01 | Start of stage 4 |
| COD limit, VAT treatment | Nothing: settings with defaults | Before launch |
| Payment provider | PAY-03 | Stage 5 (start merchant onboarding during stage 3) |
| Courier | SHP-04 | Stage 5; a courier account for manual booking by launch |
| Return window | RET-01 | Stage 5 |

---

## Team staffing and duration (superseded by the solo build order)

Estimates assume developers who know Laravel and have read `docs/ARCHITECTURE.md` and `docs/DEVELOPER_GUIDE.md`. They are planning figures, not commitments; integrations depend on how quickly providers issue sandbox and production credentials.

| Milestone | Backend effort | Notes |
|---|---|---|
| M0 follow-ups | 1 week | CI first, so every later pull request is checked |
| M1 Catalog | 2 to 3 weeks | Variant and attribute model is the bulk; search depends on ADR-020 |
| M2 Inventory and Cart | 2 weeks | Inventory needs MySQL concurrency tests |
| M3 Checkout and Orders | 3 weeks | The highest-risk milestone. Do not split place-order across developers |
| M4 Payments | 2 to 3 weeks | Per provider after the first: about 1 week |
| M5 Shipping and notifications | 3 weeks | Per courier after the first: about 1 week |
| M6 | 4 weeks, parallelisable | |
| M7 Production readiness | 2 weeks | Starts earlier in practice: staging should exist from M1 |

With two backend developers working in parallel after M3, the single-vendor launch is roughly 16 to 18 weeks of backend work from today, consistent with the 24-week plan in SRS §12 once frontend integration, QA and UAT are included.

---

## Gates

Each milestone is finished when:

1. Its tasks meet the definition of done in `docs/DEVELOPER_GUIDE.md` §8.
2. The matching SRS §13.3 scenarios pass as automated tests:

| Milestone | Scenarios |
|---|---|
| M3 | 1 (guest COD purchase), 5 (multiple variations), 7 (cancel eligible order), 8 (admin updates status), 12 (two customers, last unit) |
| M4 | 2 (bKash), 3 (card), 4 (failed payment, retry), 13 (duplicate callbacks), 11 (refund) |
| M5 | 9 (track shipment), 14 (delivery fails, order returned) |
| M6 | 6 (coupon), 10 (return request) |

3. The storefront or admin screens for that milestone run against the API with `NEXT_PUBLIC_API_URL` set, with no mock data left in their code path.

---

## Risks

| Risk | Effect | Mitigation |
|---|---|---|
| Payment or courier credentials arrive late | M4 or M5 slips | Start merchant onboarding now (owner). Build against the driver contract with a fake driver so everything else proceeds |
| Open business decisions (VAT, COD limit, return window) | Rework in checkout and returns | They are settings, not code: `settings` table values with safe defaults. Listed in `docs/CONTEXT.md` §6 |
| Place-order written by several people at once | Subtle money or stock bugs | One owner for CHK-04 and ORD-01; concurrency tests on MySQL are part of the task |
| COD fraud and refused parcels | Margin loss after launch | ORD-07 risk check before confirmation; courier success-rate lookup where the courier offers one |
| Frontend types drift from the API | Integration churn | OpenAPI document (FND-08) and mapper functions in `frontend/src/lib/api` |
| Upazila to courier-area mapping is incomplete | Wrong routing, returns | SHP-02 is scheduled inside M5, with the mapping reviewed by operations |
| SMS cost from OTP abuse | Budget | Per-phone and per-IP limits exist; add a daily cap and alert in NTF-05 |
