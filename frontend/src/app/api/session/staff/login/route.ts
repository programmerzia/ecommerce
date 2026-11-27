import { fields, signInHandler } from "@/lib/session/handlers";

export const dynamic = "force-dynamic";

/** Staff sign-in (POST /admin/auth/login). Sets the staff cookie; returns { staff, expires_at }. */
export const POST = signInHandler("staff", "/admin/auth/login", fields(["email", "password"], { device_name: "admin-web" }));
