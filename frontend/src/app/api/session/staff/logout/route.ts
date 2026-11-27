import { signOutHandler } from "@/lib/session/handlers";

export const dynamic = "force-dynamic";

/** Revokes the staff token (POST /admin/auth/logout) and clears the staff cookie. */
export const POST = signOutHandler("staff", "/admin/auth/logout");
