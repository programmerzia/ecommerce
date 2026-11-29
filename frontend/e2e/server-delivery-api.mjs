// Walks one order from "pending confirmation" to "completed" through the admin API,
// the way a staff member would: confirm, book a manual-courier shipment, move it to delivered.
// Usage: E2E_API_URL=... E2E_ADMIN_PASSWORD=... node e2e/server-delivery-api.mjs <order-public-id>
const API = process.env.E2E_API_URL || "http://localhost:8010/api/v1";
const email = process.env.E2E_ADMIN_EMAIL || "admin@example.com";
const password = process.env.E2E_ADMIN_PASSWORD || "change-me-now";
const orderId = process.argv[2];
if (!orderId) {
  console.log("FAIL usage: pass the order public id");
  process.exit(1);
}

let token = "";
let failed = 0;
async function call(method, path, body, extraHeaders = {}) {
  const res = await fetch(API + path, {
    method,
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...extraHeaders,
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = await res.json().catch(() => ({}));
  return { status: res.status, json };
}
function step(name, ok, detail = "") {
  if (!ok) failed++;
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ": " + detail : ""}`);
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const key = () => `e2e-${Date.now()}-${Math.random().toString(16).slice(2)}`;

let r = await call("POST", "/admin/auth/login", { email, password });
token = r.json?.data?.token || "";
step("admin signs in", r.status === 200 && !!token, `status ${r.status}`);

r = await call("GET", `/admin/orders/${orderId}`);
step("order loads", r.status === 200, `status=${r.json?.data?.status} payment=${r.json?.data?.payment_status}`);

r = await call("POST", `/admin/orders/${orderId}/confirm`, {});
step("confirm", r.status < 300, `status ${r.status} ${r.json?.code || ""} ${r.json?.message || ""}`);

r = await call(
  "POST",
  `/admin/orders/${orderId}/shipments`,
  { courier: "manual", courier_name: "Demo Rider", consignment_id: `SRV-${Date.now()}` },
  { "Idempotency-Key": key() },
);
const shipmentId = r.json?.data?.id || r.json?.data?.public_id;
step("book shipment (manual courier)", r.status < 300 && !!shipmentId, `status ${r.status} ${r.json?.code || ""} ${r.json?.message || ""}`);

for (const move of ["pickup-requested", "picked-up", "in-transit", "out-for-delivery", "delivered"]) {
  r = await call("POST", `/admin/shipments/${shipmentId}/${move}`, {});
  step(`shipment ${move}`, r.status < 300, `status ${r.status} ${r.json?.code || ""} ${r.json?.message || ""}`);
}

// Completion and COD collection run on the queue.
let order;
for (let i = 0; i < 15; i++) {
  await sleep(2000);
  order = (await call("GET", `/admin/orders/${orderId}`)).json?.data;
  if (order?.status === "completed") break;
}
step("order completed by the queue worker", order?.status === "completed", `status=${order?.status}`);
step("COD marked collected", ["paid", "collected"].includes(order?.payment_status), `payment_status=${order?.payment_status}`);

process.exit(failed ? 1 : 0);
