// Section 1 of the admin brief: smoke every admin screen (sidebar + detail pages), sort each sortable header once,
// try a search box where present, and switch language to Bangla and back on a few pages.
// Run: node e2e/admin-smoke.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  BASE, launch, instrument, step, adminLogin, waitIdle, finish, failures, log, apiLogin, api, shot,
} from './lib/admin-helpers.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const navSrc = fs.readFileSync(path.resolve(here, '..', 'src/components/admin/nav.ts'), 'utf8');
const hrefs = [...new Set([...navSrc.matchAll(/href: "(\/admin[^"]*)"/g)].map((m) => m[1]))];

const browser = await launch();
const page = await browser.newPage();
await adminLogin(page);
const bag = instrument(page, '');

// Detail pages: take real ids from the API when data exists.
const token = await apiLogin();
const extra = [];
if (token) {
  const orders = await api('GET', '/admin/orders?per_page=1', { token });
  const oid = orders.json?.data?.[0]?.id;
  if (oid) extra.push(`/admin/orders/${oid}`, `/admin/orders/print?ids=${oid}&doc=invoice`);
  const rets = await api('GET', '/admin/returns?per_page=1', { token });
  const rid = rets.json?.data?.[0]?.id;
  if (rid) extra.push(`/admin/returns/${rid}`);
  const prods = await api('GET', '/admin/products?per_page=1', { token });
  const pid = prods.json?.data?.[0]?.id;
  if (pid) extra.push(`/admin/products/${pid}`);
  extra.push('/admin/products/new');
} else {
  log('NOTE could not obtain API token for detail-page ids');
}

const sortable = ['data-sort-key'];
const langPages = new Set(['/admin', '/admin/orders', '/admin/products', '/admin/settings']);

for (const href of [...hrefs, ...extra]) {
  const name = `page ${href}`;
  await step(name, async () => {
    const res = await page.goto(`${BASE}${href}`, { waitUntil: 'networkidle0', timeout: 30000 });
    if (!res || res.status() >= 400) throw new Error(`HTTP ${res?.status()}`);
    await waitIdle(page, 1000);
    const text = (await page.evaluate(() => document.body.innerText)).trim();
    if (text.length < 40) throw new Error('page looks empty');
    if (/Something went wrong|Application error|Unhandled Runtime Error/i.test(text)) throw new Error('error boundary text shown');
    // sortable headers, each clicked once
    const keys = await page.$$eval('button[data-sort-key]', (els) => els.map((e) => e.getAttribute('data-sort-key')));
    for (const key of [...new Set(keys)]) {
      await step(`${href} sort ${key}`, async () => {
        await page.click(`button[data-sort-key="${key}"]`);
        await waitIdle(page, 700);
      }, page, bag);
    }
    // search box, when there is one
    const search = await page.$('input[type="search"], input[placeholder*="Search" i], input[placeholder*="খুঁজ"]');
    if (search) {
      await step(`${href} search`, async () => {
        await search.click({ clickCount: 3 });
        await search.type('E2E');
        await waitIdle(page, 800);
        await search.click({ clickCount: 3 });
        await page.keyboard.press('Backspace');
        await waitIdle(page, 800);
      }, page, bag);
    }
    if (langPages.has(href)) {
      await step(`${href} bangla and back`, async () => {
        const btn = await page.evaluateHandle(() => [...document.querySelectorAll('button')].find((b) => ['বাংলা', 'EN'].includes(b.textContent.trim())));
        const el = btn.asElement();
        if (!el) throw new Error('language switch not found');
        const before = await page.evaluate(() => document.body.innerText.length);
        await el.click();
        await waitIdle(page, 800);
        const bnText = await page.evaluate(() => document.body.innerText);
        if (!/[ঀ-৿]/.test(bnText)) throw new Error('no Bangla glyphs after switch');
        const back = await page.evaluateHandle(() => [...document.querySelectorAll('button')].find((b) => ['বাংলা', 'EN'].includes(b.textContent.trim())));
        await back.asElement().click();
        await waitIdle(page, 800);
        const afterText = await page.evaluate(() => document.body.innerText.length);
        if (!before || !afterText) throw new Error('empty text');
      }, page, bag);
    }
  }, page, bag);
}

// Mobile width check on the dashboard: no horizontal page scroll.
await page.setViewport({ width: 390, height: 844 });
await step('mobile dashboard no horizontal scroll', async () => {
  await page.goto(`${BASE}/admin`, { waitUntil: 'networkidle0' });
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  if (overflow > 2) throw new Error(`page overflows by ${overflow}px`);
}, page, bag);

await browser.close();
finish();
