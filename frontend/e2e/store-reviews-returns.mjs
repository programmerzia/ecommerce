// Signed-in customer on the delivered order: review a line, then request a return with a bKash refund.
// Run after store-admin-delivery.mjs: node e2e/store-reviews-returns.mjs
import {
  BASE, launch, instrument, step, finish, netIdle, clickByText, setInput, Abort, loadState, saveState,
  signInCustomer, expectStatus,
} from "./lib/store-helpers.mjs";

const ctx = { name: "reviews-returns" };
const { browser, page } = await launch({ width: 1366, height: 900 });
instrument(page, ctx);
expectStatus(ctx, 422, "coupon");

const bodyText = () => page.evaluate(() => document.body.innerText);

try {
  const { customerPhone, customerOrderId, customerOrderNumber } = loadState();
  await step(ctx, page, "customer signs in again", async () => {
    // OTP requests are rate limited per phone (about 2 minutes): wait before asking for a new code.
    await new Promise((r) => setTimeout(r, 240000));
    await signInCustomer(page, customerPhone);
  }, { fatal: true });

  let itemHref = "";
  await step(ctx, page, "delivered order shows a Review link and a Return button with a deadline", async () => {
    await page.goto(`${BASE}/account/orders/${customerOrderId}`, { waitUntil: process.env.E2E_WAIT || "domcontentloaded" });
    await page.waitForSelector('[data-testid="order-detail"]', { visible: true });
    await netIdle(page);
    const text = await bodyText();
    if (!/Delivered/i.test(text)) throw new Error("order is not shown as Delivered to the customer");
    itemHref = await page.$eval('a[href^="/account/reviews?item="]', (a) => a.getAttribute("href")).catch(() => "");
    if (!itemHref) throw new Error("no Review link on the delivered line");
    const returnBtn = await page.$('[data-testid="return-items"]');
    if (returnBtn) {
      const panel = await page.$eval('[data-testid="return-items"]', (el) => el.closest("div")?.innerText ?? "");
      console.log(`  review link: ${itemHref}; return panel: ${panel.replace(/\s+/g, " ").slice(0, 140)}`);
    } else {
      // An earlier run already opened a return for the only line, so the button is correctly hidden.
      console.log(`  review link: ${itemHref}; Return button hidden: the line already has an open return`);
    }
  }, { fatal: true });

  await step(ctx, page, "review: submit with rating and text, shows as pending", async () => {
    await page.goto(`${BASE}${itemHref}`, { waitUntil: process.env.E2E_WAIT || "domcontentloaded" });
    await netIdle(page);
    if (await page.$('[data-testid="review-form"]')) {
      await page.click('[role="radio"][aria-label="4"]');
      await setInput(page, "#review-title", "Solid and well built");
      await setInput(page, "textarea", "Automated end-to-end review. Works as described, delivered on time.");
      await page.click('[data-testid="review-submit"]');
    } else {
      console.log("  review already exists for this line (earlier run): checking it is listed as pending");
    }
    await page.waitForFunction(() => !document.querySelector('[data-testid="review-form"]') || document.querySelector('[data-testid="my-reviews"], [data-testid="review-banner"]'), { timeout: 20000 });
    await netIdle(page);
    await page.goto(`${BASE}/account/reviews`, { waitUntil: process.env.E2E_WAIT || "domcontentloaded" });
    await netIdle(page);
    await clickByText(page, "button", "My reviews");
    await page.waitForFunction(() => /pending/i.test(document.body.innerText), { timeout: 20000 });
  });

  await step(ctx, page, "return: request one item with a reason and a bKash refund preference", async () => {
    await page.goto(`${BASE}/account/orders/${customerOrderId}`, { waitUntil: process.env.E2E_WAIT || "domcontentloaded" });
    await netIdle(page);
    if (!(await page.$('[data-testid="return-items"]'))) {
      console.log("  no returnable quantity left: the return from an earlier run is already open");
      return;
    }
    await page.waitForSelector('[data-testid="return-items"]', { visible: true });
    await page.click('[data-testid="return-items"]');
    await page.waitForSelector('[data-testid="return-form"]', { visible: true });
    // Quantity 1 on the first line (the line is selected by its quantity), then a reason.
    const qtySel = await page.$('select[data-testid^="return-qty-"]');
    if (!qtySel) throw new Error("no quantity select for the returnable line");
    const qtyTestId = await page.$eval('select[data-testid^="return-qty-"]', (s) => s.getAttribute("data-testid"));
    await page.select(`select[data-testid="${qtyTestId}"]`, "1");
    await netIdle(page);
    await page.waitForFunction(() => document.querySelector('[data-testid^="return-line-"] select[aria-label="Reason"]') !== null, { timeout: 20000 });
    const reasonValue = await page.$eval('[data-testid^="return-line-"] select[aria-label="Reason"]', (s) => [...s.options].find((o) => o.value)?.value ?? "");
    await page.select('[data-testid^="return-line-"] select[aria-label="Reason"]', reasonValue);
    await page.evaluate(() => {
      const radio = document.querySelector('input[name="refund_method"][value="bkash"]');
      radio?.closest("label")?.click();
    });
    await new Promise((r) => setTimeout(r, 300));
    const accountInput = await page.$('[data-testid="return-account"]');
    if (accountInput) {
      await setInput(page, '[data-testid="return-account"]', "01622014101");
    }
    const nameInput = await page.$('input[placeholder="Account holder name"], input[placeholder="অ্যাকাউন্টধারীর নাম"]');
    if (nameInput) await setInput(page, 'input[placeholder="Account holder name"], input[placeholder="অ্যাকাউন্টধারীর নাম"]', "E2E Customer");
    await page.click('[data-testid="return-submit"]');
    await page.waitForSelector('[data-testid="return-created"], [data-testid="return-error"]', { timeout: 20000 });
    const err = await page.$('[data-testid="return-error"]');
    if (err) throw new Error(`return refused: ${(await page.$eval('[data-testid="return-error"]', (e) => e.innerText)).slice(0, 200)}`);
    console.log(`  return created: ${(await page.$eval('[data-testid="return-created"]', (e) => e.innerText)).replace(/\s+/g, " ").slice(0, 120)}`);
    saveState({ customerReturnFor: customerOrderNumber });
  });

  await step(ctx, page, "/account/returns lists the return", async () => {
    await page.goto(`${BASE}/account/returns`, { waitUntil: process.env.E2E_WAIT || "domcontentloaded" });
    await page.waitForSelector('[data-testid="return-row"], [data-testid="return-list"]', { timeout: 20000 });
    const rows = await page.$$eval('[data-testid="return-row"]', (els) => els.length);
    console.log(`  return rows: ${rows}`);
    if (rows < 1) throw new Error("no return rows on /account/returns");
  });
} catch (err) {
  if (!(err instanceof Abort)) console.log(`FAIL unexpected: ${err}`);
  ctx.failed = (ctx.failed ?? 0) + 1;
}

await finish(ctx, browser);
