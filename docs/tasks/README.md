# Task Lists

Work items for everything after the foundation. Milestones and ordering are in `docs/plans/ROADMAP.md`.

| File | Milestones | Prefixes |
|---|---|---|
| `00-foundation.md` | M0: what is built, and its follow-ups | FND |
| `01-core-commerce.md` | M1 to M3: catalog, inventory, cart, checkout, orders | CAT, INV, CRT, CHK, ORD |
| `02-integrations.md` | M4 to M5: payments, shipping, notifications | PAY, SHP, NTF |
| `03-growth-and-operations.md` | M6 to M9: promotions, returns, engagement, CMS, reporting, operations, marketplace, mobile | PRM, RET, ENG, CMS, RPT, OPS, MKT, MOB |
| `04-frontend-integration.md` | Switching the Next.js app from mock data to the API | FE |

## How to use them

1. Pick the lowest-numbered open task whose dependencies are done. Put your name in the **Owner** column in the same pull request that starts the work.
2. Before coding, read the task's module section in `docs/ARCHITECTURE.md` §6, its tables in `docs/DATABASE.md` and its endpoints in `docs/API_CONTRACT.md` §6. Those are the specification; the task row is the summary.
3. Follow `docs/DEVELOPER_GUIDE.md` §3 (generate, then edit). A task is finished when it meets §8 of that guide and its own **Done when** column.
4. Tick the task (`[x]`) in the pull request that completes it.
5. If the design in the docs is wrong or incomplete, change the docs in the same pull request and say so in its description. If the change contradicts an ADR, add a new ADR that supersedes it; do not edit history.

Task ids are stable. Code comments and other documents refer to them (for example `task SHP-02`), so never renumber; append new ids at the end of a prefix.

Who should take which task (junior, mid, senior) is in `docs/DEVELOPER_GUIDE.md` §10. Most CRUD-shaped tasks start with `php artisan make:module-crud`.

Sizes: **S** up to a day, **M** two to three days, **L** about a week.
