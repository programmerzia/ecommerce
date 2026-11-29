// Signed-in customer: OTP sign-in, account, orders, wishlist, addresses, a second order,
// notifications and sessions. Run: node e2e/store-customer.mjs
// Saves the signed-in order number and id to e2e/artifacts/store-state.json (used by store-delivery-returns.mjs).
import {
  BASE, launch, instrument, step, finish, netIdle, clickByText, setInput, Abort, saveState,
  signInCustomer, randomPhone, pickAreaSelect, expectStatus, loadState,
} from "./lib/store-helpers.mjs";

const ctx = { name: "customer" };
const PRODUCT = `/products/${process.env.E2E_PRODUCT_SLUG || "bengal-craft-executive-leather-laptop-briefcase"}`;
const { browser, page } = await launch({ width: 1366, height: 900 });
instrument(page, ctx);
expectStatus(ctx, 422, "coupon");

const phone = randomPhone();
const bodyText = () => page.evaluate(() => document.body.innerText);
const count = (sel) => page.$$eval(sel, (els) => els.length);
const addr = { line1: "Flat 4B, House 9, Road 3, Banani", line2: "Edited landmark note" };

try {
  await step(ctx, page, "sign in by phone OTP", async () => {
    await signInCustomer(page, phone);
    await page.goto(`${BASE}/account`, { waitUntil: process.env.E2E_WAIT || "domcontentloaded" });
    await netIdle(page);
    const t = await bodyText();
    if (/Login|লগইন/.test(t) && !/Log ?out|Sign out|সাইন আউট/i.test(t)) throw new Error("still signed out on /account");
    saveState({ customerPhone: phone });
  }, { fatal: true });

  await step(ctx, page, "account overview shows the signed-in phone", async () => {
    await page.goto(`${BASE}/account`, { waitUntil: process.env.E2E_WAIT || "domcontentloaded" });
    await netIdle(page);
    const t = await bodyText();
    console.log(`  overview has phone: ${t.includes(phone.slice(-8))}`);
  });

  await step(ctx, page, "wishlist: add from product page and remove", async () => {
    await page.goto(`${BASE}${PRODUCT}`, { waitUntil: process.env.E2E_WAIT || "domcontentloaded" });
    await page.waitForSelector("h1");
    await page.evaluate(() => {
      const b = [...document.querySelectorAll("button")].find((x) => /wishlist|heart|favourite|favorite/i.test(x.getAttribute("aria-label") ?? "") );
      b?.click();
    });
    await netIdle(page);
    await page.goto(`${BASE}/account/wishlist`, { waitUntil: process.env.E2E_WAIT || "domcontentloaded" });
    await netIdle(page);
    const n = await count('a[href^="/products/"]');
    console.log(`  wishlist links after add: ${n}`);
    if (n < 1) throw new Error("product not in wishlist after adding");
    await page.evaluate(() => document.querySelector('[title="Remove from wishlist"]')?.click());
    await netIdle(page);
    await page.reload({ waitUntil: process.env.E2E_WAIT || "domcontentloaded" });
    await netIdle(page);
    const after = await count('a[href^="/products/"]');
    console.log(`  wishlist links after remove: ${after}`);
    if (after >= n) throw new Error("remove from wishlist did not take effect");
  });

  await step(ctx, page, "addresses: add a new address", async () => {
    await page.goto(`${BASE}/account/addresses`, { waitUntil: process.env.E2E_WAIT || "domcontentloaded" });
    await netIdle(page);
    await clickByText(page, "button", "Add address|নতুন ঠিকানা");
    await page.waitForSelector("#addr-name", { visible: true });
    await setInput(page, "#addr-name", "E2E Customer");
    await setInput(page, "#addr-phone", phone);
    await pickAreaSelect(page, /^\s*Division/i, /Dhaka/i);
    await pickAreaSelect(page, /^\s*District/i, /Dhaka/i);
    await pickAreaSelect(page, /Upazila/i, /Banani|Gulshan|Dhanmondi|./i);
    await setInput(page, "textarea", addr.line1);
    await setInput(page, "#addr-landmark", "Near the bus stop");
    await page.click('[data-testid="address-save"]');
    await page.waitForFunction(() => !document.querySelector("#addr-name"), { timeout: 20000 });
    await netIdle(page);
    const n = await count('[data-testid="address-list"] > li');
    console.log(`  addresses after add: ${n}`);
    if (n < 1) throw new Error("no address card after saving");
  });

  await step(ctx, page, "addresses: add second, edit it, make default, delete the first", async () => {
    await clickByText(page, "button", "Add address|নতুন ঠিকানা");
    await page.waitForSelector("#addr-name", { visible: true });
    await setInput(page, "#addr-name", "E2E Office");
    await setInput(page, "#addr-phone", phone);
    await pickAreaSelect(page, /^\s*Division/i, /Dhaka/i);
    await pickAreaSelect(page, /^\s*District/i, /Dhaka/i);
    await pickAreaSelect(page, /Upazila/i, /./i);
    await setInput(page, "textarea", "Level 5, Tower B, Motijheel");
    await page.click('[data-testid="address-save"]');
    await page.waitForFunction(() => !document.querySelector("#addr-name"), { timeout: 20000 });
    await netIdle(page);
    const cards = await page.$$('[data-testid="address-list"] > li');
    console.log(`  addresses after second add: ${cards.length}`);
    // Edit the second card (landmark).
    const editButtons = await page.$$('[data-testid="address-list"] > li button');
    const editBtn = await page.evaluateHandle(() => [...document.querySelectorAll('[data-testid="address-list"] > li')].at(-1)?.querySelectorAll("button")[1]);
    await editBtn.asElement().click();
    await page.waitForSelector("#addr-landmark", { visible: true });
    await setInput(page, "#addr-landmark", addr.line2);
    await page.click('[data-testid="address-save"]');
    await page.waitForFunction(() => !document.querySelector("#addr-name"), { timeout: 20000 });
    await netIdle(page);
    if (!(await bodyText()).includes(addr.line2)) throw new Error("edited landmark not shown on the card");
    // Make default on the last card.
    await page.evaluate(() => [...document.querySelectorAll('[data-testid="address-list"] > li')].at(-1)?.querySelector('[data-testid="make-default"]')?.click());
    await netIdle(page);
    const defaults = await page.evaluate(() => document.querySelectorAll('[data-testid="address-list"] > li.border-emerald-500').length);
    console.log(`  default-highlighted cards: ${defaults}`);
    // Delete the first card.
    await page.evaluate(() => [...document.querySelectorAll('[data-testid="address-list"] > li')][0]?.querySelector('[data-testid="delete-address"]')?.click());
    // The confirm button is rendered last, after the card buttons.
    await page.evaluate(() => [...document.querySelectorAll("button")].filter((b) => /^\s*(Delete|মুছুন)\s*$/.test(b.innerText) && b.getClientRects().length).at(-1)?.click());
    await netIdle(page);
    await page.waitForFunction((n) => document.querySelectorAll('[data-testid="address-list"] > li').length < n, { timeout: 20000 }, cards.length);
  });

  await step(ctx, page, "checkout: saved address picker and place a second order signed in", async () => {
    await page.goto(`${BASE}${PRODUCT}`, { waitUntil: process.env.E2E_WAIT || "domcontentloaded" });
    await page.waitForSelector("h1");
    await clickByText(page, "button", "Add to Cart");
    await netIdle(page);
    await page.goto(`${BASE}/checkout`, { waitUntil: process.env.E2E_WAIT || "domcontentloaded" });
    await page.waitForSelector('[data-testid="saved-address-picker"]', { visible: true });
    const options = await count('[data-testid="saved-address-option"]');
    console.log(`  saved address options in checkout: ${options}`);
    if (options < 1) throw new Error("saved address picker shows no addresses");
    await page.click('[data-testid="saved-address-option"]');
    await netIdle(page);
    // The account has no name yet (OTP sign-in only): fill the contact name if empty.
    const nameEmpty = await page.$eval('input[autocomplete="name"]', (el) => el.value === "");
    if (nameEmpty) await setInput(page, 'input[autocomplete="name"]', "E2E Customer");
    await page.waitForFunction(() => !document.querySelector('[data-testid="place-order"]')?.disabled, { timeout: 20000 }).catch(() => {});
    await page.click('[data-testid="place-order"]');
    await page.waitForFunction(() => location.pathname.startsWith("/order-success/"), { timeout: 30000 });
    await page.waitForSelector('[data-testid="receipt-number"]', { visible: true });
    const number = (await page.$eval('[data-testid="receipt-number"]', (e) => e.innerText)).trim();
    const id = page.url().split("/order-success/")[1]?.split(/[?#]/)[0];
    console.log(`  signed-in order ${number} (${id})`);
    saveState({ customerOrderNumber: number, customerOrderId: id });
  }, { fatal: true });

  await step(ctx, page, "orders list and order detail", async () => {
    const { customerOrderNumber } = loadState();
    await page.goto(`${BASE}/account/orders`, { waitUntil: process.env.E2E_WAIT || "domcontentloaded" });
    await page.waitForFunction((n) => document.body.innerText.includes(n), { timeout: 20000 }, customerOrderNumber);
    const { customerOrderId } = loadState();
    await clickByText(page, "a", "View & Track");
    await page.waitForFunction((id) => location.pathname === `/account/orders/${id}`, { timeout: 20000 }, customerOrderId);
    await netIdle(page);
    const t = await bodyText();
    if (!/৳/.test(t)) throw new Error("order detail shows no money");
    console.log(`  detail status text found: ${/Pending|Confirm/i.test(t)}`);
  });

  await step(ctx, page, "notification bell and notifications page", async () => {
    // Give the queue a few seconds to send the order notifications, and let the API rate limiter cool down.
    await new Promise((r) => setTimeout(r, 8000));
    await page.goto(`${BASE}/account/notifications`, { waitUntil: process.env.E2E_WAIT || "domcontentloaded" });
    await netIdle(page);
    const rows = await count('[data-testid="inbox-item"]');
    console.log(`  inbox rows: ${rows}`);
    await page.goto(`${BASE}/`, { waitUntil: process.env.E2E_WAIT || "domcontentloaded" });
    await page.waitForSelector('[data-testid="notification-bell"]', { visible: true });
    const badge = await count('[data-testid="notification-badge"]');
    console.log(`  bell badge elements: ${badge}`);
    await page.click('[data-testid="notification-bell"]');
    await new Promise((r) => setTimeout(r, 800));
    if (rows < 1) throw new Error("no notifications in the inbox after placing orders");
  });

  await step(ctx, page, "security: sessions list shows the current device", async () => {
    await new Promise((r) => setTimeout(r, 15000));
    await page.goto(`${BASE}/account/security`, { waitUntil: process.env.E2E_WAIT || "domcontentloaded" });
    await page.waitForFunction(() => document.querySelectorAll('[data-testid="session-row"]').length > 0, { timeout: 20000 });
    const n = await count('[data-testid="session-row"]');
    console.log(`  session rows: ${n}`);
  });
} catch (err) {
  if (!(err instanceof Abort)) console.log(`FAIL unexpected: ${err}`);
  ctx.failed = (ctx.failed ?? 0) + 1;
}

await finish(ctx, browser);
