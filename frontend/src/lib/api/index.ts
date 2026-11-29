/**
 * API layer entry point. Import from "@/lib/api", never from a component with fetch().
 *
 * One file per backend module (auth.ts, locations.ts, catalog.ts, then cart.ts,
 * checkout.ts, orders.ts ... as each module ships). See docs/FRONTEND_INTEGRATION.md.
 */

export * from "./client";
export * from "./money";
export * from "./auth";
export * from "./locations";
export * from "./catalog";
export * from "./cart";
export * from "./checkout";
export * from "./orders";
export * from "./admin-catalog";
export * from "./admin-taxonomy";
export * from "./admin-system";
export * from "./admin-inventory";
export * from "./shipments";
export * from "./admin-notifications";
export * from "./coupons";
export * from "./cms";
export * from "./admin-staff";
export * from "./admin-settings";
export * from "./admin-reports";
export * from "./admin-risk";
export * from "./notifications";
export * from "./settings";
export * from "./admin-sms";
export * from "./errors";
export * from "./uploads";
export * from "./addresses";
export * from "./reviews";
export * from "./support";
export * from "./admin-engagement";
export * from "./returns";
export * from "./vat";
export * from "./bulk";
export * from "./admin-roles";
export * from "./sitemap";
