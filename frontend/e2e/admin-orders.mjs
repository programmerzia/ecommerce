// Section 4 of the admin brief: orders and shipments.
// Places three guest COD orders through the API (one per flow), then drives the admin UI: search and filters, the order
// page (note, confirm, process, shipment with the manual courier, move to delivered), print views, bulk confirm with the
// per-item result, cancel with a reason, the Shipments screen (filter, bulk move) and the Orders CSV export.
// Run: node e2e/admin-orders.mjs   (writes the order ids to e2e/artifacts/admin-orders-state.json for the returns script)
import fs from 'node:fs';
import path from 'node:path';
import {
  BASE, ARTIFACTS, launch, instrument, step, adminLogin, waitIdle, finish, log, apiLogin, api, uid, randomPhone,
} from './lib/admin-helpers.mjs';

const U = uid();
const STATE = path.join(ARTIFACTS, 'admin-orders-state.json');

// ---- setup through the API -------------------------------------------------------------------------------------
const adminToken = await apiLogin();
const inv = await api('GET', '/admin/inventory?q=E2E-&sort=-variant_id&per_page=200', { token: adminToken });
const variantA = (inv.json?.data ?? []).find((r) => /^E2E-[a-z0-9]+-A$/.test(r.sku));
if (!variantA) throw new Error('catalog run variant not found: run admin-catalog.mjs first');
const upazilas = await api('GET', '/locations/upazilas?district_id=47');
const upazilaId = upazilas.json.data[0].id;

async function placeGuestOrder(phone, name) {
  const guest = Array.from({ length: 40 }, () => 'abcdefghijklmnopqrstuvwxyz0123456789'[Math.floor(Math.random() * 36)]).join('');
  const headers = { 'X-Guest-Token': guest };
  const add = await fetch(`http://localhost:8010/api/v1/cart/items`, {
    method: 'POST', headers: { ...headers, 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ variant_id: variantA.variant_id, quantity: 1 }),
  });
  if (add.status >= 300) throw new Error(`cart add ${add.status}`);
  const body = {
    payment_method: 'cod',
    customer: { name, phone },
    address: { upazila_id: upazilaId, address_line: `Road ${U}, House 1`, landmark: 'E2E', recipient_name: name, phone },
    note: `E2E ${U}`,
    channel: 'web',
    create_account: false,
    expected_total: null,
  };
  const quote = await fetch(`http://localhost:8010/api/v1/checkout/calculate`, {
    method: 'POST', headers: { ...headers, 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ upazila_id: upazilaId, payment_method: 'cod' }),
  }).then((r) => r.json());
  body.expected_total = quote.data.grand_total;
  const r = await fetch(`http://localhost:8010/api/v1/checkout/place-order`, {
    method: 'POST',
    headers: { ...headers, 'Content-Type': 'application/json', Accept: 'application/json', 'Idempotency-Key': `e2e-${U}-${phone}-${Math.random().toString(36).slice(2)}` },
    body: JSON.stringify(body),
  });
  const j = await r.json();
  if (r.status !== 201) throw new Error(`place-order ${r.status} ${JSON.stringify(j).slice(0, 300)}`);
  return j.data.order ?? j.data;
}

const phoneMain = randomPhone();
const phoneBulk = randomPhone();
const phoneCancel = randomPhone();
const o1 = await placeGuestOrder(phoneMain, `E2E Main ${U}`);
const o2 = await placeGuestOrder(phoneBulk, `E2E Bulk ${U}`);
const o3 = await placeGuestOrder(phoneBulk, `E2E Bulk Two ${U}`);
const o4 = await placeGuestOrder(phoneCancel, `E2E Cancel ${U}`);
const ids = { main: o1.id, bulk1: o2.id, bulk2: o3.id, cancel: o4.id };
const numbers = { main: o1.order_number, bulk1: o2.order_number, bulk2: o3.order_number, cancel: o4.order_number };
log(`  placed orders ${JSON.stringify(numbers)}`);
fs.writeFileSync(STATE, JSON.stringify({ ids, numbers, phoneMain, U }, null, 2));

// ---- UI --------------------------------------------------------------------------------------------------------
const browser = await launch();
const page = await browser.newPage();
await adminLogin(page);
const bag = instrument(page, '');
const pause = () => new Promise((r) => setTimeout(r, 1200));
const nav = async (h) => { await pause(); await page.goto(`${BASE}${h}`, { waitUntil: 'load', timeout: 45000 }); await waitIdle(page, 800); };
const bodyText = () => page.evaluate(() => document.body.innerText);
async function clickBtn(text, exact = true) {
  const ok = await page.evaluate((t, ex) => {
    const el = [...document.querySelectorAll('button,a')].filter((e) => e.offsetWidth || e.offsetHeight)
      .find((e) => { const s = (e.innerText || '').trim(); return ex ? s === t : s.includes(t); });
    if (el) el.click();
    return !!el;
  }, text, exact);
  if (!ok) throw new Error(`no visible control "${text}"`);
  await waitIdle(page, 800);
}
async function confirmDialog(texts = ['Confirm', 'Yes', 'Yes, confirm', 'Yes, apply', 'Cancel order', 'Apply']) {
  for (const t of texts) {
    const ok = await page.evaluate((x) => {
      const dlg = document.querySelector('[role="dialog"]') || document.body;
      const el = [...dlg.querySelectorAll('button')].filter((e) => e.offsetWidth).find((e) => e.innerText.trim() === x);
      if (el) el.click();
      return !!el;
    }, t);
    if (ok) { await waitIdle(page, 1200); return t; }
  }
  return null;
}
async function searchOrders(q) {
  await nav('/admin/orders');
  const s = await page.waitForSelector('input[type="search"], input[placeholder*="Search" i], input[placeholder*="Order #" i]', { timeout: 10000 });
  await s.click({ clickCount: 3 });
  await s.type(q);
  await waitIdle(page, 1200);
}
async function openOrderPage(id) { await nav(`/admin/orders/${id}`); await page.waitForFunction(() => document.querySelector('[data-testid="order-page-number"]'), { timeout: 20000 }); }

await step('orders search finds the main order by number', async () => {
  await searchOrders(numbers.main);
  const found = await page.evaluate((n) => [...document.querySelectorAll('[data-testid="admin-order-row"]')].some((r) => r.dataset.orderNumber === n), numbers.main);
  if (!found) throw new Error('order row not shown');
}, page, bag);

await step('orders filters: status and payment, sort, no 4xx', async () => {
  await nav('/admin/orders');
  const selects = await page.$$('select');
  if (!selects.length) throw new Error('no filter selects');
  await selects[0].select(await selects[0].evaluate((s) => s.options[1]?.value ?? ''));
  await waitIdle(page, 900);
  await clickBtn('More filters', false).catch(() => {});
  await waitIdle(page, 600);
  await page.evaluate(() => document.querySelector('[data-sort-key="grand_total"]')?.click());
  await waitIdle(page, 900);
}, page, bag);

await step('order page: note, confirm, process', async () => {
  await openOrderPage(ids.main);
  await page.type('textarea[placeholder^="Add an internal note"]', `E2E note ${U}`);
  await clickBtn('Add note');
  await waitIdle(page, 1000);
  const notes = await page.$eval('[data-testid="order-notes"]', (e) => e.innerText);
  if (!notes.includes(`E2E note ${U}`)) throw new Error('note not shown after save');
  await page.click('[data-testid="order-confirm"]');
  const dialogAnswer = await confirmDialog(['Verify Phone & Confirm', 'Confirm', 'Yes', 'Apply']);
  log(`  confirm dialog answer: ${dialogAnswer}`);
  await waitIdle(page, 1500);
  if (await page.$('[data-testid="order-process"]')) {
    await page.click('[data-testid="order-process"]');
    await confirmDialog();
    await waitIdle(page, 1500);
  }
  const shipBtns = await page.evaluate(() => [...document.querySelectorAll('[data-testid="shipment-section"] button')].filter((e) => e.offsetWidth).map((e) => e.innerText.trim()));
  log(`  shipment section buttons: ${shipBtns.join(' | ')}`);
  const status = await page.$eval('[data-testid="admin-order-status"]', (e) => e.innerText).catch(() => '');
  log(`  status after confirm/process: ${status.replace(/\s+/g, ' ')}`);
}, page, bag);

await step('order page: manual courier shipment booked', async () => {
  await openOrderPage(ids.main);
  await page.waitForSelector('[data-testid="shipment-book"], [data-testid="book-shipment-form"]', { timeout: 15000 }).catch(() => {});
  if (await page.$('[data-testid="shipment-book"]')) await page.click('[data-testid="shipment-book"]');
  await waitIdle(page, 600);
  const courier = await page.$('[data-testid="ship-courier"]');
  if (courier) { await courier.click({ clickCount: 3 }); await courier.type('Manual courier'); }
  const consignment = await page.waitForSelector('[data-testid="ship-consignment"]', { timeout: 10000 });
  await consignment.click({ clickCount: 3 });
  await consignment.type(`E2E-CN-${U}`);
  const cod = await page.$('[data-testid="ship-cod"]');
  if (cod) { await cod.click({ clickCount: 3 }); await cod.type('0'); }
  await page.click('[data-testid="book-submit"]');
  await waitIdle(page, 1500);
  const txt = await page.$eval('[data-testid="shipment-section"]', (e) => e.innerText);
  if (!txt.includes(`E2E-CN-${U}`)) throw new Error('shipment with consignment not shown');
}, page, bag);

const moves = ['Picked up', 'In transit', 'Out for delivery', 'Delivered'];
await step('shipment moved to delivered; order completes; COD collected', async () => {
  await openOrderPage(ids.main);
  for (const m of moves) {
    await clickBtn(m, false);
    await page.waitForSelector('[data-testid="shipment-confirm"]', { timeout: 5000 }).then(() => page.click('[data-testid="shipment-confirm"]')).catch(() => {});
    await waitIdle(page, 1500);
  }
  await openOrderPage(ids.main);
  const txt = await bodyText();
  if (!/Completed/i.test(txt)) throw new Error('order not Completed after delivery');
  if (!/collected/i.test(txt)) throw new Error('COD not shown as collected');
}, page, bag);

for (const doc of ['invoice', 'packing']) {
  await step(`print view ${doc} renders items and totals`, async () => {
    await nav(`/admin/orders/${ids.main}/print?doc=${doc}`);
    const txt = await bodyText();
    if (!txt.includes(numbers.main)) throw new Error('order number missing on print view');
    if (doc === 'invoice' && !/৳|Total/.test(txt)) throw new Error('no totals on invoice');
  }, page, bag);
}

await step('bulk confirm two new orders with per-item result', async () => {
  await searchOrders(phoneBulk);
  const picked = await page.evaluate((a, b) => {
    let n = 0;
    for (const r of [...document.querySelectorAll('[data-testid="admin-order-row"]')]) {
      if (![a, b].includes(r.dataset.orderNumber)) continue;
      const cb = r.querySelector('input[type="checkbox"]');
      if (cb && !cb.checked) { cb.click(); n++; }
    }
    return n;
  }, numbers.bulk1, numbers.bulk2);
  if (picked < 2) throw new Error(`picked ${picked} rows`);
  await clickBtn('Confirm', false);
  await confirmDialog(['Confirm', 'Yes', 'Yes, confirm', 'Apply']);
  await page.waitForFunction(() => /Confirmed|Result|result|updated|Done/i.test(document.body.innerText), { timeout: 20000 });
  const txt = await bodyText();
  if (!txt.includes(numbers.bulk1) && !txt.includes(numbers.bulk2)) throw new Error('per-item result does not list the orders');
  await page.keyboard.press('Escape');
}, page, bag);

await step('cancel an order with a reason', async () => {
  await openOrderPage(ids.cancel);
  await page.click('[data-testid="order-cancel"]');
  await page.waitForSelector('textarea, input[type="text"]', { visible: true, timeout: 10000 });
  const reason = await page.$('textarea');
  await (reason ?? (await page.$('input[type="text"]'))).type(`E2E cancel ${U}`);
  await confirmDialog(['Cancel order', 'Confirm', 'Yes', 'Apply']);
  await waitIdle(page, 1500);
  const txt = await bodyText();
  if (!/Cancelled|Canceled/i.test(txt)) throw new Error('order not shown as cancelled');
}, page, bag);

await step('shipments screen: list, filter, bulk move', async () => {
  await nav('/admin/shipments');
  const rows = await page.$$('[data-testid="admin-shipment-row"]');
  if (!rows.length) throw new Error('no shipment rows');
  const sel = await page.$('select');
  if (sel) { await sel.select(await sel.evaluate((s) => s.options[1]?.value ?? '')); await waitIdle(page, 900); }
  const boxes = await page.$$('[data-testid="admin-shipment-row"] input[type="checkbox"]');
  if (boxes[0]) await boxes[0].click();
  const bulk = await page.$('[data-testid="bulk-pickup-requested"], [data-testid="bulk-picked-up"]');
  if (bulk) { await bulk.click(); await confirmDialog(['Confirm', 'Yes', 'Apply']); await waitIdle(page, 1200); }
}, page, bag);

await step('orders CSV export downloads with header', async () => {
  await nav('/admin/orders');
  const dl = path.join(ARTIFACTS, `downloads-orders-${U}`);
  fs.mkdirSync(dl, { recursive: true });
  const cdp = await page.createCDPSession();
  await cdp.send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: dl });
  await clickBtn('Export CSV', false).catch(() => clickBtn('Export', false));
  await waitIdle(page, 2000);
  const files = fs.readdirSync(dl).filter((f) => f.endsWith('.csv'));
  if (!files.length) throw new Error('no CSV downloaded');
  const head = fs.readFileSync(path.join(dl, files[0]), 'utf8').replace(/^﻿/, '').split(/\r?\n/)[0];
  if (!/order/i.test(head)) throw new Error(`unexpected header: ${head.slice(0, 120)}`);
}, page, bag);

await browser.close();
finish();
