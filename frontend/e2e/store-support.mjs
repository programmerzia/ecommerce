// Support: guest ticket from /contact, lookup in /support/track, then a signed-in ticket with a reply.
// Run: node e2e/store-support.mjs
import {
  BASE, launch, instrument, step, finish, netIdle, clickByText, setInput, Abort, saveState,
  signInCustomer, randomPhone, expectStatus, loadState,
} from "./lib/store-helpers.mjs";

const ctx = { name: "support" };
const { browser, page } = await launch({ width: 1366, height: 900 });
instrument(page, ctx);
expectStatus(ctx, 422, "coupon");

const bodyText = () => page.evaluate(() => document.body.innerText);
const pickFirstCategory = () =>
  page.evaluate(() => {
    const sel = document.querySelector("#c-category");
    const opt = [...sel.options].find((o) => o.value);
    return opt?.value ?? "";
  });

try {
  let guestTicket = "";
  await step(ctx, page, "guest creates a ticket on /contact and sees a ticket number", async () => {
    await page.goto(`${BASE}/contact`, { waitUntil: process.env.E2E_WAIT || "domcontentloaded" });
    await page.waitForSelector("#c-name", { visible: true });
    await setInput(page, "#c-name", "E2E Guest Support");
    const guestPhone = randomPhone();
    await setInput(page, "#c-phone", guestPhone);
    const cat = await pickFirstCategory();
    await page.select("#c-category", cat);
    await netIdle(page);
    await setInput(page, "#c-subject", "E2E guest question about delivery");
    await setInput(page, "#c-message", "This is an automated end-to-end test message. Please ignore.");
    await page.click('[data-testid="contact-submit"]');
    await page.waitForSelector('[data-testid="ticket-number"]', { visible: true });
    guestTicket = (await page.$eval('[data-testid="ticket-number"]', (e) => e.innerText)).trim();
    console.log(`  guest ticket: ${guestTicket}`);
    if (!/^TKT-/i.test(guestTicket)) throw new Error(`unexpected ticket number "${guestTicket}"`);
    saveState({ guestTicket, guestTicketPhone: guestPhone });
  }, { fatal: true });

  await step(ctx, page, "support/track finds the guest ticket by number and phone", async () => {
    const { guestTicket: num } = loadState();
    const phone = await page.evaluate(() => null);
    await page.goto(`${BASE}/support/track`, { waitUntil: process.env.E2E_WAIT || "domcontentloaded" });
    await setInput(page, "#t-number", num);
    // The phone of the guest ticket is not kept in state; reuse a fresh guest ticket phone is not possible,
    // so look the ticket up with the same phone the form used: read it back from the contact page is not allowed.
    // Use the phone stored by the contact step instead.
    const savedPhone = loadState().guestTicketPhone;
    if (!savedPhone) throw new Error("guest phone not saved by the contact step");
    await setInput(page, "#t-phone", savedPhone);
    await page.click('[data-testid="track-submit"]');
    await page.waitForSelector('[data-testid="track-result"]', { visible: true });
    const t = await bodyText();
    if (!t.includes(num)) throw new Error("track result does not show the ticket number");
    console.log(`  track status: ${(await page.$eval('[data-testid="ticket-status"]', (e) => e.innerText).catch(() => "?"))}`);
    void phone;
  });

  await step(ctx, page, "signed-in customer opens a ticket in /account/support and replies", async () => {
    await signInCustomer(page, randomPhone());
    await page.goto(`${BASE}/contact`, { waitUntil: process.env.E2E_WAIT || "domcontentloaded" });
    await page.waitForSelector("#c-subject", { visible: true });
    const cat = await pickFirstCategory();
    await page.select("#c-category", cat);
    await netIdle(page);
    await setInput(page, "#c-subject", "E2E signed-in ticket");
    await setInput(page, "#c-message", "Signed-in automated test ticket. Please ignore.");
    await page.click('[data-testid="contact-submit"]');
    await page.waitForSelector('[data-testid="ticket-number"]', { visible: true });
    const number = (await page.$eval('[data-testid="ticket-number"]', (e) => e.innerText)).trim();
    console.log(`  signed-in ticket: ${number}`);
    await page.goto(`${BASE}/account/support`, { waitUntil: process.env.E2E_WAIT || "domcontentloaded" });
    await page.waitForFunction((n) => document.body.innerText.includes(n), { timeout: 20000 }, number);
    await clickByText(page, "a", "E2E signed-in ticket|" + number);
    await page.waitForFunction(() => location.pathname.startsWith("/account/support/"), { timeout: 20000 });
    await page.waitForSelector('[data-testid="ticket-thread"]', { visible: true });
    const before = await page.$$eval('[data-testid="ticket-thread"] > li', (els) => els.length);
    await setInput(page, '[data-testid="reply-box"] textarea, textarea', "Follow-up reply from the automated test.");
    await page.click('[data-testid="reply-submit"]');
    await page.waitForFunction((n) => document.querySelectorAll('[data-testid="ticket-thread"] > li').length > n, { timeout: 20000 }, before);
    console.log(`  thread messages: ${before} -> ${await page.$$eval('[data-testid="ticket-thread"] > li', (els) => els.length)}`);
    saveState({ customerTicket: number });
  });
} catch (err) {
  if (!(err instanceof Abort)) console.log(`FAIL unexpected: ${err}`);
  ctx.failed = (ctx.failed ?? 0) + 1;
}

await finish(ctx, browser);
