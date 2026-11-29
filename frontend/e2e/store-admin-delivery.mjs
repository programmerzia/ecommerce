// Admin drives the signed-in customer's order to delivered: confirm, process, book manual courier,
// then pickup requested -> picked up -> in transit -> out for delivery -> delivered.
// Run: node e2e/store-admin-delivery.mjs   (reads customerOrderId from e2e/artifacts/store-state.json)
import {
  BASE, ADMIN, launch, instrument, step, finish, netIdle, clickByText, setInput, Abort, loadState, saveState,
} from "./lib/store-helpers.mjs";

const ctx = { name: "admin-delivery" };
const { browser, page } = await launch({ width: 1366, height: 900 });
instrument(page, ctx);

const bodyText = () => page.evaluate(() => document.body.innerText);
const MOVES = ["pickup-requested", "picked-up", "in-transit", "out-for-delivery", "delivered"];

try {
  await step(ctx, page, "admin signs in", async () => {
    await page.goto(`${BASE}/admin/login`, { waitUntil: process.env.E2E_WAIT || "domcontentloaded" });
    await page.waitForSelector('input[type="email"]', { visible: true });
    await setInput(page, 'input[type="email"]', ADMIN.email);
    await setInput(page, 'input[type="password"]', ADMIN.password);
    await page.click('button[type="submit"]');
    await page.waitForFunction(() => location.pathname.startsWith("/admin") && !location.pathname.includes("/login"), { timeout: 20000 });
    await netIdle(page);
  }, { fatal: true });

  const { customerOrderId, customerOrderNumber } = loadState();
  console.log(`  order ${customerOrderNumber} (${customerOrderId})`);

  await step(ctx, page, "admin confirms the order", async () => {
    await page.goto(`${BASE}/admin/orders/${customerOrderId}`, { waitUntil: process.env.E2E_WAIT || "domcontentloaded" });
    await page.waitForSelector('[data-testid="order-details"], [data-testid="order-history"], [data-testid="order-confirm"]', { timeout: 20000 });
    if (await page.$('[data-testid="order-confirm"]')) {
      await page.click('[data-testid="order-confirm"]');
      await netIdle(page);
    }
    await page.waitForFunction(() => !document.querySelector('[data-testid="order-confirm"]'), { timeout: 20000 });
  }, { fatal: true });

  await step(ctx, page, "admin processes the order if the action is offered", async () => {
    if (await page.$('[data-testid="order-process"]')) {
      await page.click('[data-testid="order-process"]');
      await netIdle(page);
    }
  });

  await step(ctx, page, "admin books a shipment with the manual courier", async () => {
    if (await page.$('[data-testid="shipment-moves"]')) {
      console.log("  shipment already booked by an earlier run: skipping booking");
      return;
    }
    await clickByText(page, "button", "Book shipment");
    await page.waitForSelector("#ship-courier", { visible: true });
    await setInput(page, "#ship-courier", "Manual courier (E2E)");
    await setInput(page, "#ship-consignment", `E2E-${Date.now().toString().slice(-8)}`);
    await page.click('[data-testid="book-submit"]');
    await page.waitForFunction(() => !document.querySelector("#ship-courier"), { timeout: 20000 });
    await netIdle(page);
    await page.waitForSelector('[data-testid="shipment-moves"]', { timeout: 20000 });
  }, { fatal: true });

  for (const move of MOVES) {
    await step(ctx, page, `shipment move: ${move}`, async () => {
      await page.waitForSelector(`[data-testid="shipment-move-${move}"]`, { timeout: 20000 });
      await page.click(`[data-testid="shipment-move-${move}"]`);
      // Only delivered, returned and cancel ask for confirmation; the others apply straight away.
      await new Promise((r) => setTimeout(r, 800));
      if (await page.$('[data-testid="shipment-confirm"]')) {
        await page.click('[data-testid="shipment-confirm"]');
        await page.waitForFunction(() => !document.querySelector('[data-testid="shipment-confirm"]'), { timeout: 20000 });
      }
      await netIdle(page);
      // The queue completes the order a few seconds after delivery; give it time between moves.
      await new Promise((r) => setTimeout(r, 2500));
      await page.reload({ waitUntil: process.env.E2E_WAIT || "domcontentloaded" });
      await netIdle(page);
    }, { fatal: move === "pickup_requested" });
  }

  await step(ctx, page, "order shows delivered after the queue completes", async () => {
    let ok = false;
    for (let i = 0; i < 10 && !ok; i++) {
      await page.reload({ waitUntil: process.env.E2E_WAIT || "domcontentloaded" });
      await netIdle(page);
      ok = /Delivered/i.test(await bodyText());
      if (!ok) await new Promise((r) => setTimeout(r, 3000));
    }
    if (!ok) throw new Error("order page never shows Delivered");
    saveState({ deliveredAt: new Date().toISOString() });
  });
} catch (err) {
  if (!(err instanceof Abort)) console.log(`FAIL unexpected: ${err}`);
  ctx.failed = (ctx.failed ?? 0) + 1;
}

await finish(ctx, browser);
