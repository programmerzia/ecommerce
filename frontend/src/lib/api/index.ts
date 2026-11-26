/**
 * API layer entry point. Import from "@/lib/api", never from a component with fetch().
 *
 * One file per backend module (auth.ts, locations.ts, then catalog.ts, cart.ts,
 * checkout.ts, orders.ts ... as each module ships). See docs/FRONTEND_INTEGRATION.md.
 */

export * from "./client";
export * from "./money";
export * from "./auth";
export * from "./locations";
