// Static pages, SEO endpoints, 404 page, and leftover demo contact details in the footer and top bar.
// Run: node e2e/store-static-seo.mjs
import {
  BASE, launch, instrument, step, finish, netIdle, Abort,
} from "./lib/store-helpers.mjs";

const ctx = { name: "static-seo" };
const { browser, page } = await launch({ width: 1366, height: 900 });
instrument(page, ctx);

try {
  await step(ctx, page, "footer CMS page links open a real page", async () => {
    await page.goto(`${BASE}/`, { waitUntil: process.env.E2E_WAIT || "domcontentloaded" });
    await page.waitForSelector("footer", { timeout: 20000 });
    // The footer reads the CMS page list on the client, so the links arrive after the first paint.
    await page.waitForSelector("footer a[href^='/pages/']", { timeout: 20000 }).catch(() => {});
    const links = await page.$$eval("footer a[href^='/pages/']", (as) => [...new Set(as.map((a) => a.getAttribute("href")))]);
    console.log(`  footer page links: ${links.join(", ") || "(none)"}`);
    if (links.length === 0) throw new Error("no /pages/ links in the footer");
    const bad = [];
    for (const href of links) {
      await page.goto(`${BASE}${href}`, { waitUntil: process.env.E2E_WAIT || "domcontentloaded" });
      await netIdle(page);
      const t = await page.evaluate(() => document.body.innerText.trim());
      const status = /not found|404|Something went wrong/i.test(t.slice(0, 400)) ? "BAD" : "ok";
      console.log(`  ${href}: ${status} (${t.length} chars)`);
      if (status === "BAD" || t.length < 80) bad.push(href);
    }
    if (bad.length) throw new Error(`pages not rendering: ${bad.join(", ")}`);
  });

  await step(ctx, page, "/sitemap.xml responds with a urlset", async () => {
    const res = await page.goto(`${BASE}/sitemap.xml`, { waitUntil: process.env.E2E_WAIT || "domcontentloaded" });
    const body = await page.content();
    console.log(`  status ${res.status()}, urls: ${(body.match(/<loc>/g) ?? []).length}`);
    if (res.status() !== 200 || !body.includes("<urlset")) throw new Error(`status ${res.status()}, no urlset`);
  });

  await step(ctx, page, "/robots.txt responds", async () => {
    const res = await page.goto(`${BASE}/robots.txt`, { waitUntil: process.env.E2E_WAIT || "domcontentloaded" });
    const text = await page.evaluate(() => document.body.innerText);
    console.log(`  status ${res.status()}: ${text.replace(/\s+/g, " ").slice(0, 160)}`);
    if (res.status() !== 200 || !/User-agent/i.test(text)) throw new Error("robots.txt missing or malformed");
  });

  await step(ctx, page, "unknown URL shows a proper 404 page", async () => {
    const res = await page.goto(`${BASE}/this-page-does-not-exist-e2e`, { waitUntil: process.env.E2E_WAIT || "domcontentloaded" });
    await netIdle(page);
    const t = await page.evaluate(() => document.body.innerText);
    console.log(`  status ${res.status()}: ${t.replace(/\s+/g, " ").slice(0, 120)}`);
    if (res.status() !== 404) throw new Error(`expected HTTP 404, got ${res.status()}`);
    if (!/not found|404|page/i.test(t)) throw new Error("404 page has no readable message");
  });

  await step(ctx, page, "footer and top bar show no hardcoded demo contact details", async () => {
    await page.goto(`${BASE}/`, { waitUntil: process.env.E2E_WAIT || "domcontentloaded" });
    await netIdle(page);
    const info = await page.evaluate(() => {
      const footer = document.querySelector("footer")?.innerText ?? "";
      const top = document.querySelector('[data-testid="topbar-message"]')?.parentElement?.innerText ?? "";
      const hidden = ["footer-address", "footer-phone", "footer-email"].map((id) => [id, !!document.querySelector(`[data-testid="${id}"]`)]);
      return { footer, top, hidden };
    });
    console.log(`  contact elements rendered (should follow settings): ${JSON.stringify(info.hidden)}`);
    const suspects = /(\+?880\s?1\d{3}|01[3-9]\d{8}|@example\.|info@|support@|demo)/i;
    const found = [info.footer, info.top].map((s) => s.match(suspects)?.[0]).filter(Boolean);
    if (found.length) throw new Error(`demo-looking contact text found: ${found.join(", ")}`);
  });
} catch (err) {
  if (!(err instanceof Abort)) console.log(`FAIL unexpected: ${err}`);
  ctx.failed = (ctx.failed ?? 0) + 1;
}

await finish(ctx, browser);
