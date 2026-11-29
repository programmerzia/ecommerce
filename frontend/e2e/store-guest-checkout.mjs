// Guest checkout with cash on delivery, then guest order tracking.
// Run: node e2e/store-guest-checkout.mjs   (writes the order number to e2e/artifacts/store-state.json)
import {
  BASE, launch, instrument, step, finish, netIdle, clickByText, setInput, Abort,
  saveState, loadState, expectStatus, randomPhone,
} from "./lib/store-helpers.mjs";

const ctx = { name: "guest" };
const PRODUCT = `/products/${process.env.E2E_PRODUCT_SLUG || "bengal-craft-executive-leather-laptop-briefcase"}`;
const { browser, page } = await launch({ width: 1366, height: 900 });
instrument(page, ctx);
// Invalid coupon is rejected by design; the API answers it with a 4xx.
expectStatus(ctx, 422, "coupon");
expectStatus(ctx, 422, "quote");

const phone = randomPhone();
const bodyText = () => page.evaluate(() => document.body.innerText);
const text = (testid) =>
  page.$eval(`[data-testid="${testid}"]`, (el) => el.innerText.trim()).catch(() => "");
const selectByLabel = async (labelRe, optionRe) => {
  // Find the select next to the label, tag it, wait for its options, then pick with page.select (real events).
  const tag = `sel-${Math.random().toString(36).slice(2, 8)}`;
  await page.waitForFunction(
    (lre, t) => {
      const label = [...document.querySelectorAll("label")].find((l) => new RegExp(lre, "i").test(l.innerText));
      const sel = label?.parentElement?.querySelector("select");
      if (!sel) return false;
      sel.setAttribute("data-e2e", t);
      return sel.options.length > 0;
    },
    { timeout: 20000 },
    labelRe.source,
    tag,
  );
  const value = await page.$eval(`select[data-e2e="${tag}"]`, (sel, ore) => {
    const opt = [...sel.options].find((o) => new RegExp(ore, "i").test(o.text)) ?? sel.options[0];
    return opt.value;
  }, optionRe.source);
  const current = await page.$eval(`select[data-e2e="${tag}"]`, (sel) => sel.value);
  if (current !== value) {
    await page.select(`select[data-e2e="${tag}"]`, value);
    await netIdle(page);
  }
};

try {
  await step(ctx, page, "add product to cart", async () => {
    await page.goto(`${BASE}${PRODUCT}`, { waitUntil: process.env.E2E_WAIT || "domcontentloaded" });
    await page.waitForSelector("h1");
    await clickByText(page, "button", "Add to Cart");
    await netIdle(page);
  }, { fatal: true });

  await step(ctx, page, "cart: change quantity", async () => {
    await page.goto(`${BASE}/cart`, { waitUntil: process.env.E2E_WAIT || "domcontentloaded" });
    await page.waitForSelector('button[aria-label="Increase quantity"]', { visible: true });
    const before = await bodyText();
    await page.click('button[aria-label="Increase quantity"]');
    await netIdle(page);
    await page.waitForFunction(() => /\b2\b/.test(document.body.innerText), { timeout: 20000 });
    const after = await bodyText();
    if (before === after) throw new Error("cart text unchanged after increasing quantity");
  }, { fatal: true });

  await step(ctx, page, "coupon: invalid code is rejected", async () => {
    await page.waitForSelector('input[aria-label="Coupon code"]', { visible: true });
    await setInput(page, 'input[aria-label="Coupon code"]', "NOTAREALCODE");
    await clickByText(page, "button", "^\\s*Apply\\s*$");
    await page.waitForSelector('[data-testid="coupon-error"], [data-testid="coupon-reason"]', { visible: true });
    const msg = await page.$eval('[data-testid="coupon-error"], [data-testid="coupon-reason"]', (e) => e.innerText);
    console.log(`  invalid coupon message: ${msg}`);
  });

  await step(ctx, page, "coupon: WELCOME200 applied and discount shown", async () => {
    await setInput(page, 'input[aria-label="Coupon code"]', "WELCOME200");
    await clickByText(page, "button", "^\\s*Apply\\s*$");
    await page.waitForSelector('[data-testid="coupon-applied"]', { visible: true });
    const discount = await page.$eval('[data-testid="coupon-applied"]', (e) => e.innerText).catch(() => "");
    console.log(`  applied: ${discount.replace(/\s+/g, " ").slice(0, 120)}`);
  });

  await step(ctx, page, "proceed to checkout", async () => {
    await clickByText(page, "a, button", "Proceed to Checkout");
    await page.waitForFunction(() => location.pathname.startsWith("/checkout"), { timeout: 20000 });
    await page.waitForSelector('input[type="tel"]', { visible: true });
  }, { fatal: true });

  await step(ctx, page, "checkout: contact and Division > District > Upazila address", async () => {
    await setInput(page, 'input[autocomplete="name"]', "E2E Guest Customer");
    await setInput(page, 'input[type="tel"]', phone);
    await page.waitForFunction(() => document.querySelectorAll('select').length >= 3, { timeout: 20000 });
    await selectByLabel(/^\s*Division/i, /Dhaka/i);
    await selectByLabel(/^\s*District/i, /Dhaka/i);
    await selectByLabel(/Upazila/i, /./);
    await setInput(page, "textarea", "House 12, Road 5, Dhanmondi, E2E test address");
    await page.waitForFunction(
      () => /৳\s?[\d,]+/.test(document.querySelector('[data-testid="delivery-charge"]')?.innerText ?? ""),
      { timeout: 20000 },
    ).catch(() => {});
    const delivery = await text("delivery-charge");
    const grand = await text("grand-total");
    console.log(`  delivery=${delivery} grand=${grand}`);
    if (!/৳|FREE/i.test(delivery)) throw new Error(`delivery charge not shown from server quote: "${delivery}"`);
    if (!/৳/.test(grand)) throw new Error(`grand total not shown: "${grand}"`);
  });

  await step(ctx, page, "checkout: pick cash on delivery", async () => {
    const picked = await page.evaluate(() => {
      const radios = [...document.querySelectorAll('input[name="payment_method"]')];
      const cod = radios.find((r) => /cod|cash/i.test(r.closest("label, div")?.parentElement?.innerText ?? r.closest("div")?.innerText ?? ""));
      const target = cod ?? radios[0];
      if (!target) return "none";
      target.click();
      return target.closest("div")?.innerText.slice(0, 40) ?? "?";
    });
    console.log(`  payment option clicked: ${picked.replace(/\s+/g, " ")}`);
    if (picked === "none") throw new Error("no payment method radios");
  });

  await step(ctx, page, "place order (COD)", async () => {
    await page.click('[data-testid="place-order"]');
    await page.waitForFunction(() => location.pathname.startsWith("/order-success/"), { timeout: 30000 });
    await page.waitForSelector('[data-testid="receipt-number"]', { visible: true });
    const number = (await text("receipt-number")).trim();
    const total = await text("receipt-total");
    const id = page.url().split("/order-success/")[1]?.split(/[?#]/)[0];
    console.log(`  order number=${number} total=${total} url=${page.url()}`);
    if (!/^[A-Z]{2,4}-[A-Z0-9]+$/i.test(number)) throw new Error(`odd order number "${number}"`);
    saveState({ guestOrderNumber: number, guestOrderId: id, guestPhone: phone, guestOrderTotal: total });
  }, { fatal: true });

  await step(ctx, page, "track the order by number and phone", async () => {
    const { guestOrderNumber } = loadState();
    await page.goto(`${BASE}/track-order`, { waitUntil: process.env.E2E_WAIT || "domcontentloaded" });
    await setInput(page, 'input[name="order_number"]', guestOrderNumber);
    await setInput(page, 'input[type="tel"], input[placeholder="017XXXXXXXX"]', phone);
    await page.click('[data-testid="track-submit"]');
    await page.waitForFunction(
      (n) => document.body.innerText.includes(n) || document.querySelector('[data-testid="track-not-found"]'),
      { timeout: 20000 },
      guestOrderNumber,
    );
    if (await page.$('[data-testid="track-not-found"]')) throw new Error("tracking says order not found");
    const result = (await page.evaluate(() => document.body.innerText)).replace(/\s+/g, " ");
    console.log(`  tracking: ${result.slice(result.indexOf(guestOrderNumber) - 20, result.indexOf(guestOrderNumber) + 160)}`);
  });
} catch (err) {
  if (!(err instanceof Abort)) console.log(`FAIL unexpected: ${err}`);
  ctx.failed = (ctx.failed ?? 0) + 1;
}

await finish(ctx, browser);
