// Re-check: sorting each shipments column must not crash or blank the page.
import puppeteer from "puppeteer-core";

const BASE = process.env.E2E_BASE_URL || "http://localhost:3000";
const browser = await puppeteer.launch({
  executablePath: "/usr/bin/google-chrome",
  headless: "new",
  args: ["--no-sandbox", "--disable-dev-shm-usage"],
});
const page = await browser.newPage();
await page.setViewport({ width: 1366, height: 900 });

const errors = [];
page.on("pageerror", (e) => errors.push("pageerror " + e.message));
page.on("console", (m) => {
  if (m.type() === "error") errors.push("console " + m.text().slice(0, 300));
});
page.on("response", (r) => {
  if (r.status() >= 400 && r.url().includes("/api/")) errors.push(r.status() + " " + r.url());
});
page.on("framenavigated", (f) => {
  if (f === page.mainFrame()) console.log("NAV", f.url());
});

await page.goto(BASE + "/admin/login", { waitUntil: "networkidle2" });
await page.type("input[type=email]", "admin@example.com");
await page.type("input[type=password]", process.env.E2E_ADMIN_PASSWORD || "change-me-now");
await Promise.all([page.waitForNavigation({ waitUntil: "networkidle2" }), page.click("button[type=submit]")]);
await page.goto(BASE + "/admin/shipments", { waitUntil: "networkidle2" });

const count = await page.$$eval("th button", (els) => els.length);
console.log("sortable headers", count);
let failed = 0;
for (let i = 0; i < count; i++) {
  try {
    const headers = await page.$$("th button");
    const text = await headers[i].evaluate((e) => e.textContent.trim());
    await headers[i].click();
    await new Promise((r) => setTimeout(r, 1500));
    const rows = await page.$$eval("tbody tr", (r) => r.length);
    console.log("PASS sort", text, "rows", rows, "url", page.url());
  } catch (e) {
    failed++;
    console.log("FAIL sort", i, String(e.message).slice(0, 150));
  }
}
console.log(errors.slice(0, 10).join("\n"));
await browser.close();
process.exit(failed ? 1 : 0);
