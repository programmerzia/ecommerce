import { fields, signInHandler } from "@/lib/session/handlers";

export const dynamic = "force-dynamic";

/** Customer sign-in, step 2 (POST /auth/verify-otp). Sets the customer cookie; returns { customer, is_new_customer, expires_at }. */
export const POST = signInHandler("customer", "/auth/verify-otp", fields(["phone", "code", "name"], { device_name: "web" }));
