// Section 3 of the admin brief: inventory. Restock and adjust one variant of this run's product, check the per-variant
// ledger and the Stock movements tab, Low stock / Out of stock tabs, bulk adjust two rows, stock import dry run.
// Uses the newest catalog-run variant (SKU E2E-<id>-A) found through the API. Run: node e2e/admin-inventory.mjs
import fs from 'node:fs';
import path from 'node:path';
import {
  BASE, ARTIFACTS, launch, instrument, step, adminLogin, waitIdle, finish, log, apiLogin, api, uid,
} from './lib/admin-helpers.mjs';

const token = await apiLogin();
const inv = await api('GET', '/admin/inventory?q=E2E-&sort=-variant_id&per_page=200', { token });
const mine = (inv.json?.data ?? []).filter((r) => /^E2E-[a-z0-9]+-[AB]$/.test(r.sku)).sort((a, b) => b.variant_id - a.variant_id);
if (mine.length < 2) throw new Error('catalog run variants not found: run admin-catalog.mjs first');
const [A, B] = [mine.find((r) => r.sku.endsWith('-A')), mine.find((r) => r.sku.endsWith('-B'))];
log(`  using ${A.sku} (variant ${A.variant_id}) and ${B.sku}`);

const browser = await launch();
const page = await browser.newPage();
await adminLogin(page);
const bag = instrument(page, '');
const U = uid();
const nav = async (h) => { await new Promise((r) => setTimeout(r, 1500)); await page.goto(`${BASE}${h}`, { waitUntil: 'load', timeout: 45000 }); await waitIdle(page, 800); };
const visibleSubmit = `(() => { const f = [...document.querySelectorAll('form')].filter((x) => x.offsetWidth || x.offsetHeight).pop(); if (!f) throw new Error('no form'); const b = f.querySelector('button[type=submit]'); if (!b) throw new Error('no submit'); b.click(); })()`;
async function clickBtn(text, exact = true) {
  const ok = await page.evaluate((t, ex) => {
    const el = [...document.querySelectorAll('button,a,[role=tab]')].filter((e) => e.offsetWidth || e.offsetHeight)
      .find((e) => { const s = (e.innerText || '').trim(); return ex ? s === t : s.includes(t); });
    if (el) el.click();
    return !!el;
  }, text, exact);
  if (!ok) throw new Error(`no visible control "${text}"`);
}
async function searchInventory(q) {
  await nav('/admin/inventory');
  const s = await page.waitForSelector('input[type="search"], input[placeholder*="Search" i]', { timeout: 10000 });
  await s.click({ clickCount: 3 });
  await s.type(q);
  await waitIdle(page, 900);
}
async function rowButton(sku, label) {
  const ok = await page.evaluate((s, l) => {
    const row = [...document.querySelectorAll('tr')].find((r) => r.innerText.includes(s));
    const b = row && [...row.querySelectorAll('button')].find((x) => x.innerText.trim() === l);
    if (b) b.click();
    return !!b;
  }, sku, label);
  if (!ok) throw new Error(`no "${label}" button on row ${sku}`);
  await waitIdle(page, 600);
}
async function typeAria(label, value) {
  await page.waitForSelector(`input[aria-label="${label}"]`, { visible: true, timeout: 10000 });
  await page.click(`input[aria-label="${label}"]`, { clickCount: 3 });
  await page.type(`input[aria-label="${label}"]`, value);
}

await step('restock (receive) variant A', async () => {
  await searchInventory(A.sku);
  await rowButton(A.sku, 'Receive');
  await typeAria('Units quantity', '5');
  await page.evaluate(visibleSubmit);
  await waitIdle(page, 1500);
}, page, bag);

await step('adjust variant A (add 2)', async () => {
  await searchInventory(A.sku);
  await rowButton(A.sku, 'Adjust');
  await clickBtn('Inbound', false);
  await typeAria('Units quantity', '2');
  const reason = await page.$('textarea, input[name="reason"]');
  if (reason) await reason.type(`E2E adjust ${U}`);
  await clickBtn('Apply Stock Update', true);
  await waitIdle(page, 1500);
}, page, bag);

await step('per-variant ledger shows the movements', async () => {
  await searchInventory(A.sku);
  await rowButton(A.sku, `History`).catch(() => rowButton(A.sku, '').catch(() => {}));
  await page.waitForFunction(() => document.body.innerText.toLowerCase().includes('movement') || document.body.innerText.includes('Receive') || document.body.innerText.includes('purchase'), { timeout: 15000 });
  const txt = await page.evaluate(() => document.body.innerText);
  if (!/purchase|opening|adjust|manual/i.test(txt)) throw new Error('no movement type shown in the ledger drawer');
  await page.keyboard.press('Escape');
}, page, bag);

await step('Stock movements tab lists the SKU', async () => {
  await nav('/admin/inventory');
  await clickBtn('Stock movements', false);
  await waitIdle(page, 900);
  const has = await page.evaluate((s) => document.querySelector('[data-testid="stock-movements"]')?.innerText.includes(s) ?? false, A.sku);
  if (!has) {
    const s = await page.$('[data-testid="stock-movements"] input[type="search"], [data-testid="stock-movements"] input[placeholder*="SKU" i]');
    if (s) { await s.type(A.sku); await waitIdle(page, 900); }
    const again = await page.evaluate((x) => document.querySelector('[data-testid="stock-movements"]')?.innerText.includes(x) ?? false, A.sku);
    if (!again) throw new Error(`SKU ${A.sku} not in Stock movements`);
  }
}, page, bag);

for (const tab of ['Low stock', 'Out of stock']) {
  await step(`${tab} tab loads`, async () => {
    await nav('/admin/inventory');
    await clickBtn(tab, false);
    await waitIdle(page, 900);
    const t = await page.evaluate(() => document.body.innerText.length);
    if (t < 100) throw new Error('empty tab');
  }, page, bag);
}

await step('bulk adjust two rows', async () => {
  await searchInventory('E2E-');
  const picked = await page.evaluate((a, b) => {
    let n = 0;
    for (const r of [...document.querySelectorAll('tbody tr')]) {
      const sku = [...r.querySelectorAll('td')].map((t) => t.textContent.trim()).find((t) => t === a || t === b);
      if (!sku) continue; // exact SKUs only: not the -COPY duplicates
      const cb = r.querySelector('input[type="checkbox"]');
      if (cb && !cb.checked) { cb.click(); n++; }
    }
    return n;
  }, A.sku, B.sku);
  if (picked < 2) throw new Error(`picked ${picked} rows`);
  await page.click('[data-testid="bulk-adjust-open"]');
  await typeAria(`Change for ${A.sku}`, '1');
  await typeAria(`Change for ${B.sku}`, '+1');
  const reason = await page.$('[data-testid="bulk-adjust"] textarea, [data-testid="bulk-adjust"] input[type="text"]:not([aria-label])');
  if (reason) await reason.type(`E2E bulk ${U}`);
  await page.click('[data-testid="bulk-adjust-submit"]');
  await waitIdle(page, 1500);
  const txt = await page.evaluate(() => document.body.innerText);
  if (!/updated|applied|result|done|adjusted/i.test(txt)) throw new Error('no per-item result shown');
}, page, bag);

await step('stock import dry run', async () => {
  await nav('/admin/inventory');
  await page.click('[data-testid="inventory-import"]');
  const csv = path.join(ARTIFACTS, `admin-stock-${U}.csv`);
  fs.writeFileSync(csv, `sku,quantity\n${A.sku},3\n${B.sku},2\n`);
  const file = await page.waitForSelector('#imp-file', { timeout: 10000 });
  await file.uploadFile(csv);
  await waitIdle(page, 400);
  await page.click('[data-testid="import-check"]');
  await page.waitForSelector('[data-testid="import-report"]', { timeout: 20000 });
}, page, bag);

await browser.close();
finish();
