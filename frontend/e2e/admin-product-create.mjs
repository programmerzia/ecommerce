// Creating a product through the step-by-step form, the way a shop owner does it:
// a step with missing fields does not let you pass, Next moves on, and the product is created with its opening stock.
// Usage: E2E_BASE_URL=... E2E_API_URL=... E2E_ADMIN_PASSWORD=... [E2E_WIDTH=360] node e2e/admin-product-create.mjs
import puppeteer from "puppeteer-core";

const BASE = process.env.E2E_BASE_URL || "http://localhost:3000";
const API = process.env.E2E_API_URL || "http://localhost:8010/api/v1";
const email = process.env.E2E_ADMIN_EMAIL || "admin@example.com";
const password = process.env.E2E_ADMIN_PASSWORD || "change-me-now";
const width = Number(process.env.E2E_WIDTH || 1366);
const U = Date.now().toString(36);
const NAME = `E2E Step Product ${U}`;

let failed = 0;
const step = (name, ok, detail = "") => {
  if (!ok) failed++;
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ": " + detail : ""}`);
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", headless: "new", args: ["--no-sandbox", "--disable-dev-shm-usage"] });
const page = await browser.newPage();
await page.setViewport({ width, height: 900, isMobile: width < 600, hasTouch: width < 600 });
const problems = [];
page.on("pageerror", (e) => problems.push("pageerror " + e.message));
page.on("response", (r) => {
  if (r.status() >= 500 && r.url().includes("/api/")) problems.push(r.status() + " " + r.url());
});

const currentStep = () => page.$eval('[data-testid="product-steps"] [aria-current="step"]', (b) => b.textContent.trim()).catch(() => "");
const errorsShown = () => page.$$eval("p.text-red-500", (ps) => ps.map((p) => p.textContent.trim()));
const clickButton = (text) =>
  page.evaluate((t) => {
    const b = [...document.querySelectorAll("#product-panel button")].find((x) => x.textContent.trim().startsWith(t));
    if (!b) return false;
    b.click();
    return true;
  }, text);
// The input or select that follows a label with this text.
const field = async (label) => {
  const h = await page.evaluateHandle((t) => {
    const l = [...document.querySelectorAll("#product-panel label")].find((x) => x.textContent.trim().startsWith(t));
    return l?.parentElement?.querySelector("input,select,textarea") ?? null;
  }, label);
  const el = h.asElement();
  if (!el) throw new Error(`no field "${label}"`);
  return el;
};
const type = async (label, value) => {
  const el = await field(label);
  await el.click({ clickCount: 3 });
  await el.type(value);
};
const wide = async () => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
const shot = (name) => page.screenshot({ path: `e2e/artifacts/product-create-${width}-${name}.png`, fullPage: true });

await page.goto(BASE + "/admin/login", { waitUntil: "networkidle2" });
await page.type("input[type=email]", email);
await page.type("input[type=password]", password);
await Promise.all([page.waitForNavigation({ waitUntil: "networkidle2" }), page.click("button[type=submit]")]);
await page.goto(BASE + "/admin/products/new", { waitUntil: "networkidle2" });
await page.waitForSelector('[data-testid="product-steps"]', { timeout: 20000 });

step("opens on step 1", (await currentStep()).includes("General"), await currentStep());
step("page fits the screen (step 1)", (await wide()) <= 1, `overflow ${await wide()}px`);

// An empty first step must not let you through, and must say why.
await clickButton("Next");
await sleep(300);
let errs = await errorsShown();
step("Next on an empty step 1 stays and shows what is missing", (await currentStep()).includes("General") && errs.length >= 3, errs.join(" | "));

await type("Product Title (English)", NAME);
await type("Product Title (বাংলা)", "টেস্ট পণ্য");
const category = await field("Category");
await category.select(await category.evaluate((el) => el.options[1].value));
await shot("1-general");
await clickButton("Next");
await sleep(400);
step("Next moves to step 2 once step 1 is complete", (await currentStep()).includes("Price and stock"), await currentStep());
step("no leftover errors on arrival", (await errorsShown()).length === 0, (await errorsShown()).join(" | "));
const sku = await (await field("SKU")).evaluate((el) => el.value);
step("SKU is suggested from the slug", sku.length > 0, sku);

// Step 2 with no price.
await clickButton("Next");
await sleep(300);
errs = await errorsShown();
step("Next without a price stays on step 2 with the error on the field", (await currentStep()).includes("Price and stock") && errs.length >= 1, errs.join(" | "));

await type("SKU", `E2E-${U}`.toUpperCase());
await type("Regular", "1500");
await type("Opening stock", "25");
await shot("2-price");
step("page fits the screen (step 2)", (await wide()) <= 1, `overflow ${await wide()}px`);
await clickButton("Next");
await sleep(400);
step("Next moves to step 3", (await currentStep()).includes("Images"), await currentStep());
await clickButton("Next");
await sleep(400);
step("Next moves to step 4", (await currentStep()).includes("SEO"), await currentStep());
await shot("4-seo");
step("page fits the screen (step 4)", (await wide()) <= 1, `overflow ${await wide()}px`);

await clickButton("Create Product");
await page.waitForFunction(() => /\/admin\/products\/\d+/.test(location.pathname), { timeout: 20000 }).catch(() => {});
const id = page.url().match(/\/admin\/products\/(\d+)/)?.[1];
step("Create Product creates it and opens its editor", Boolean(id), page.url());
await sleep(1200);
await shot("5-created");

// What the API now holds.
const login = await (await fetch(API + "/admin/auth/login", { method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json" }, body: JSON.stringify({ email, password }) })).json();
const auth = { Accept: "application/json", Authorization: `Bearer ${login?.data?.token}` };
if (id) {
  const product = (await (await fetch(`${API}/admin/products/${id}`, { headers: auth })).json()).data;
  const v = product?.variants?.[0];
  step("saved with the typed name", product?.name_en === NAME, product?.name_en);
  step("selling price defaults to the regular price", v?.selling_price?.amount === 150000 && v?.regular_price?.amount === 150000, JSON.stringify(v?.selling_price));
  const rows = (await (await fetch(`${API}/admin/inventory?q=${encodeURIComponent(v?.sku)}`, { headers: auth })).json()).data ?? [];
  const row = rows.find((r) => r.variant_id === v?.id);
  step("opening stock of 25 is on hand", row?.on_hand === 25, `on_hand=${row?.on_hand}`);
  // Leave nothing behind.
  // A product with stock cannot be deleted, so the stock is written off first.
  await fetch(`${API}/admin/inventory/${v?.id}/adjust`, { method: "POST", headers: { ...auth, "Content-Type": "application/json", "Idempotency-Key": `e2e-${U}-${width}` }, body: JSON.stringify({ delta: -25, reason: "E2E cleanup" }) });
  const del = await fetch(`${API}/admin/products/${id}`, { method: "DELETE", headers: auth });
  console.log(`cleanup: delete product ${id} -> ${del.status}`);
}
step("no page errors or server errors", problems.length === 0, problems.slice(0, 5).join(" | "));

await browser.close();
process.exit(failed ? 1 : 0);
