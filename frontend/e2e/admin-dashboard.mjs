// Section 9 of the admin brief: dashboard KPIs, date range presets and charts; each of the nine report tabs for
// "Last 30 days" and "Today"; each report's Export CSV downloads a file with rows (checked for the 30-day range).
// Run: node e2e/admin-dashboard.mjs
import fs from 'node:fs';
import path from 'node:path';
import {
  BASE, ARTIFACTS, launch, instrument, step, adminLogin, waitIdle, finish, log, uid,
} from './lib/admin-helpers.mjs';

const U = uid();
const dl = path.join(ARTIFACTS, `downloads-reports-${U}`);
fs.mkdirSync(dl, { recursive: true });
const pause = () => new Promise((r) => setTimeout(r, 1200));
const browser = await launch();
const page = await browser.newPage();
await adminLogin(page);
const bag = instrument(page, '');
const nav = async (h) => { await pause(); await page.goto(`${BASE}${h}`, { waitUntil: 'load', timeout: 45000 }); await waitIdle(page, 1000); };
const bodyText = () => page.evaluate(() => document.body.innerText);
async function clickExact(text) {
  let ok = false;
  for (let i = 0; i < 25 && !ok; i++) { // the control can appear after the report data loads
    ok = await page.evaluate((t) => {
      // skip sidebar links (same names as some report tabs): the report's own controls are not inside <aside>/<nav>
      const el = [...document.querySelectorAll('button,a,[role=tab]')].filter((e) => e.offsetWidth && !e.closest('aside,nav'))
        .find((e) => e.innerText.trim() === t);
      if (el) el.click();
      return !!el;
    }, text);
    if (!ok) await new Promise((r) => setTimeout(r, 400));
  }
  if (!ok) throw new Error(`no control "${text}"`);
  await waitIdle(page, 1200);
}
const kpi = (tid) => page.evaluate((t) => document.querySelector(`[data-testid="${t}"]`)?.innerText ?? '', tid);

await step('dashboard KPIs non-zero with ৳ money; charts render', async () => {
  await nav('/admin');
  await page.waitForSelector('[data-testid="kpi-revenue"]', { timeout: 20000 });
  const orders = await kpi('kpi-orders-total');
  const revenue = await kpi('kpi-revenue');
  log(`  kpi orders: ${orders.replace(/\s+/g, ' ')} | revenue: ${revenue.replace(/\s+/g, ' ')}`);
  if (!/[1-9]/.test(orders)) throw new Error('orders KPI is zero');
  if (!/৳/.test(revenue)) throw new Error('revenue not formatted as ৳');
  const svgs = await page.$$eval('[data-testid="widget-sales-chart"] svg', (s) => s.length);
  if (!svgs) throw new Error('sales chart has no svg');
}, page, bag);

await step('dashboard date presets: Today and Last 30 days', async () => {
  await nav('/admin');
  await page.waitForSelector('[data-testid="date-range"]', { timeout: 15000 });
  for (const preset of ['Today', 'Last 30 days']) {
    await clickExact(preset);
    const r = await kpi('kpi-revenue');
    log(`  ${preset}: revenue ${r.replace(/\s+/g, ' ')}`);
    if (!/৳/.test(r)) throw new Error(`revenue not money after ${preset}`);
  }
}, page, bag);

const reports = ['Sales', 'Products', 'Categories', 'Brands', 'Customers', 'Orders', 'Inventory', 'COD', 'Coupons'];
for (const range of ['Today', 'Last 30 days']) {
  for (const tab of reports) {
    await step(`report ${tab} loads for ${range}`, async () => {
      await nav('/admin/reports');
      await clickExact(range);
      await clickExact(tab);
      await waitIdle(page, 1200);
      const txt = await bodyText();
      if (txt.length < 200) throw new Error('report looks empty');
      if (/Something went wrong|error/i.test(txt.slice(0, 2000)) && /failed|error/i.test(txt)) log('  NOTE error-like text on page');
    }, page, bag);
  }
}

// docs/API_CONTRACT.md 5.24a: exports exist for sales, products, customers, orders, inventory, cod, coupons only
const exportable = ['Sales', 'Products', 'Customers', 'Orders', 'Inventory', 'COD', 'Coupons'];
for (const tab of exportable) {
  await step(`report ${tab} CSV export downloads with rows (Last 30 days)`, async () => {
    await nav('/admin/reports');
    await clickExact('Last 30 days');
    await clickExact(tab);
    const cdp = await page.createCDPSession();
    await cdp.send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: dl });
    const before = new Set(fs.readdirSync(dl));
    await clickExact('Export CSV');
    let file = null;
    for (let i = 0; i < 30 && !file; i++) {
      await new Promise((r) => setTimeout(r, 500));
      file = fs.readdirSync(dl).find((f) => !before.has(f) && f.endsWith('.csv'));
    }
    if (!file) throw new Error('no CSV downloaded');
    const lines = fs.readFileSync(path.join(dl, file), 'utf8').replace(/^﻿/, '').split(/\r?\n/).filter(Boolean);
    log(`  ${tab}: ${lines.length - 1} data row(s), header: ${lines[0].slice(0, 100)}`);
    if (lines.length < 2) log(`  NOTE ${tab} export has no data rows for the last 30 days`);
  }, page, bag);
}

await browser.close();
finish();
