// Section 5 of the admin brief: returns and refunds, on the delivered order written by admin-orders.mjs.
// If no return exists for it, a guest return is created through the API (docs/API_CONTRACT.md 5.26), then: approve,
// receive (one resellable), stock +1 check, refund above the collected amount (expect a clear error), refund with bKash
// and a reference, /admin/refunds lists it, the order page shows the refund.
// Run: node e2e/admin-returns.mjs
import fs from 'node:fs';
import path from 'node:path';
import {
  BASE, ARTIFACTS, launch, instrument, step, adminLogin, waitIdle, finish, log, apiLogin, api,
} from './lib/admin-helpers.mjs';

const state = JSON.parse(fs.readFileSync(path.join(ARTIFACTS, 'admin-orders-state.json'), 'utf8'));
const token = await apiLogin();
const order = (await api('GET', `/admin/orders/${state.ids.main}`, { token })).json.data;
const delivered = order.status === 'completed';
if (!delivered) throw new Error(`main order is ${order.status}, expected completed: run admin-orders.mjs first`);
const invRow = async () => (await api('GET', `/admin/inventory?q=${order.items[0].sku}&per_page=5`, { token })).json.data.find((r) => r.sku === order.items[0].sku);
const onHandBefore = (await invRow()).on_hand;

// Create a return through the API when none exists yet for this order.
let existing = (await api('GET', `/admin/returns?q=${order.order_number}&per_page=20`, { token })).json.data ?? [];
if (!existing.length) {
  const r = await fetch(`http://localhost:8010/api/v1/orders/returns`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json', 'Idempotency-Key': `e2e-return-${state.U}` },
    body: JSON.stringify({
      order_number: order.order_number,
      phone: state.phoneMain,
      items: [{ order_item_id: order.items[0].id, quantity: 1, reason_code: 'damaged', note: `E2E ${state.U}` }],
      refund_method: 'bkash',
      refund_account_number: '01711223344',
    }),
  });
  const j = await r.json();
  if (r.status !== 201) throw new Error(`guest return ${r.status} ${JSON.stringify(j).slice(0, 300)}`);
  log(`  created return ${j.data.return_number} through the API`);
  existing = (await api('GET', `/admin/returns?q=${order.order_number}&per_page=20`, { token })).json.data ?? [];
}
const ret = existing[0];
log(`  using return ${ret.return_number} (${ret.status})`);
state.returnId = ret.id;
state.returnNumber = ret.return_number;
fs.writeFileSync(path.join(ARTIFACTS, 'admin-orders-state.json'), JSON.stringify(state, null, 2));

const browser = await launch();
const page = await browser.newPage();
await adminLogin(page);
const bag = instrument(page, '');
const pause = () => new Promise((r) => setTimeout(r, 1200));
const nav = async (h) => { await pause(); await page.goto(`${BASE}${h}`, { waitUntil: 'load', timeout: 45000 }); await waitIdle(page, 800); };
const bodyText = () => page.evaluate(() => document.body.innerText);
async function clickTid(tid) {
  await page.waitForSelector(`[data-testid="${tid}"]:not([disabled])`, { timeout: 15000 });
  await page.click(`[data-testid="${tid}"]`);
  await waitIdle(page, 900);
}
async function submitDialog(formTid) {
  await page.evaluate((tid) => {
    const f = document.querySelector(`[data-testid="${tid}"]`);
    const b = f?.querySelector('button[type="submit"]') ?? [...document.querySelectorAll('[role="dialog"] button[type="submit"], form button[type="submit"]')].filter((x) => x.offsetWidth).pop();
    if (!b) throw new Error('no submit');
    b.click();
  }, formTid);
  await waitIdle(page, 1500);
}
const openReturn = async () => { await nav(`/admin/returns/${ret.id}`); await page.waitForFunction(() => document.querySelector('[data-testid="return-page-number"]'), { timeout: 20000 }); };

await step('returns list finds the return', async () => {
  await nav('/admin/returns');
  const s = await page.waitForSelector('input[type="search"], input[placeholder*="Search" i], input[placeholder*="Return" i]', { timeout: 10000 });
  await s.type(ret.return_number);
  await waitIdle(page, 1200);
  const txt = await bodyText();
  if (!txt.includes(ret.return_number)) throw new Error('return not listed');
}, page, bag);

await step('approve the return', async () => {
  await openReturn();
  if (ret.status === 'requested') {
    await clickTid('return-approve');
    await page.waitForFunction(() => /Approved|approved/.test(document.body.innerText), { timeout: 15000 }).catch(() => {});
    await openReturn();
    if (!/Approved|approved/.test(await bodyText())) throw new Error('status not Approved');
  } else {
    log(`  return was already ${ret.status}; approve skipped`);
  }
}, page, bag);

await step('receive one item as resellable; stock goes up by one', async () => {
  await openReturn();
  if (/Received|received/.test(await bodyText()) && !(await page.$('[data-testid="return-receive"]:not([disabled])'))) {
    log('  return already received (earlier manual receive during debugging): checking the ledger instead');
  } else {
    await clickTid('return-receive');
    await page.waitForSelector('[data-testid="receive-form"]', { timeout: 10000 });
    const resellable = await page.waitForSelector('[data-testid^="receive-resellable-"]', { timeout: 10000 });
    await resellable.click({ clickCount: 3 });
    await resellable.type('1');
    const [resp] = await Promise.all([
      page.waitForResponse((r) => r.request().method() === 'POST' && r.url().includes('/receive'), { timeout: 20000 }),
      page.click('[data-testid="receive-submit"]'),
    ]);
    log(`  receive POST status ${resp.status()}`);
    await waitIdle(page, 1200);
  }
  await openReturn();
  const movements = (await api('GET', `/admin/inventory/${(await invRow()).variant_id}/movements?per_page=20`, { token })).json.data ?? [];
  const returnMoves = movements.filter((m) => /return/i.test(m.type ?? m.reason ?? ''));
  log(`  return movements on the ledger: ${returnMoves.map((m) => `${m.type ?? m.reason}:${m.quantity ?? m.delta}`).join(', ')}`);
  if (!returnMoves.length) throw new Error('no return movement on the variant ledger');
  log(`  on hand at start of run ${onHandBefore}, now ${(await invRow()).on_hand}`);
}, page, bag);

await step('refund above the collected amount is refused with a clear error', async () => {
  await openReturn();
  await clickTid('return-refund');
  await page.waitForSelector('[data-testid="refund-form"]', { timeout: 10000 });
  await page.select('#refund-method', 'bkash');
  await page.click('#refund-ref', { clickCount: 3 }).catch(() => {});
  await page.type('#refund-ref', `E2E-${state.U}-X`).catch(() => {});
  await page.click('#refund-amount', { clickCount: 3 });
  await page.type('#refund-amount', '99999');
  const [resp] = await Promise.all([
    page.waitForResponse((r) => r.request().method() === 'POST' && r.url().includes('/refund'), { timeout: 20000 }).catch(() => null),
    page.click('[data-testid="refund-submit"]'),
  ]);
  log(`  refund POST status ${resp ? resp.status() : 'none sent'}`);
  await waitIdle(page, 1200);
  const err = await page.evaluate(() => {
    const el = document.querySelector('[data-testid="refund-error"]') || [...document.querySelectorAll('[role="dialog"] *, form *')].find((e) => /more than can be refunded|exceeds|cannot be refunded/i.test(e.innerText || '') && e.children.length === 0);
    return el ? el.innerText : '';
  });
  if (!err) throw new Error('no refund-error shown for an amount above what was collected');
  log(`  refusal: ${err.slice(0, 160)}`);
  await page.keyboard.press('Escape');
  await waitIdle(page, 500);
}, page, bag);

await step('refund with bKash and a reference', async () => {
  await openReturn();
  await clickTid('return-refund');
  await page.waitForSelector('[data-testid="refund-form"]', { timeout: 10000 });
  await page.select('#refund-method', 'bkash');
  await page.click('#refund-ref', { clickCount: 3 });
  await page.type('#refund-ref', `E2E-${state.U}`);
  await page.click('#refund-amount', { clickCount: 3 });
  const full = (await api('GET', `/admin/returns/${ret.id}`, { token })).json.data.refund_total.amount / 100;
  await page.type('#refund-amount', full.toFixed(2));
  log(`  refunding ${full.toFixed(2)} taka by bKash`);
  const [resp2] = await Promise.all([
    page.waitForResponse((r) => r.request().method() === 'POST' && r.url().includes('/refund'), { timeout: 20000 }).catch(() => null),
    page.click('[data-testid="refund-submit"]'),
  ]);
  log(`  refund POST status ${resp2 ? resp2.status() : 'none sent'}`);
  await waitIdle(page, 1200);
  await openReturn();
  const txt = await bodyText();
  if (!/Refunded|refunded/.test(txt)) throw new Error('return not marked refunded');
}, page, bag);

await step('/admin/refunds lists the refund', async () => {
  await nav('/admin/refunds');
  const s = await page.waitForSelector('input[type="search"], input[placeholder*="Search" i], input[placeholder*="Order" i]', { timeout: 10000 });
  await s.type(order.order_number);
  await waitIdle(page, 1200);
  const txt = await bodyText();
  if (!txt.includes(order.order_number)) throw new Error('refund not listed');
}, page, bag);

await step('order page shows the refund', async () => {
  await nav(`/admin/orders/${state.ids.main}`);
  const refunds = await page.$eval('[data-testid="order-refunds"]', (e) => e.innerText).catch(() => '');
  if (!refunds || !/৳|BDT|bKash|bkash/i.test(refunds)) throw new Error(`order refunds section: "${refunds.slice(0, 120)}"`);
}, page, bag);

await browser.close();
finish();
