import { signOutHandler } from "@/lib/session/handlers";

export const dynamic = "force-dynamic";

/** Revokes the customer token (POST /auth/logout) and clears the customer cookie. */
export const POST = signOutHandler("customer", "/auth/logout");
