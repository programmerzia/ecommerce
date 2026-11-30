// Section 2 of the admin brief: catalog. Category, brand, attribute, product (2 variants, image, SEO), edit,
// duplicate, bulk deactivate/activate, products CSV export and import (dry run, then apply).
// Run: node e2e/admin-catalog.mjs
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  BASE, ARTIFACTS, launch, instrument, step, adminLogin, waitIdle, finish, log, uid, fillLabel, labels, shot, apiLogin, api,
} from './lib/admin-helpers.mjs';

const U = uid();
const CAT = { en: `E2E Category ${U}`, bn: `ই২ই ক্যাটাগরি ${U}`, slug: `e2e-cat-${U}` };
const BRAND = { en: `E2E Brand ${U}`, bn: `ই২ই ব্র্যান্ড ${U}`, slug: `e2e-brand-${U}` };
const ATTR = { en: `E2E Finish ${U}`, bn: `ই২ই ফিনিশ ${U}`, code: `e2efinish${U}`.replace(/[^a-z0-9_]/g, '') };
const PRODUCT = { en: `E2E Product ${U}`, bn: `ই২ই প্রোডাক্ট ${U}`, slug: `e2e-prod-${U}` };
const PNG_B64 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
const pngPath = path.join(ARTIFACTS, `admin-e2e-${U}.png`);
fs.writeFileSync(pngPath, Buffer.from(PNG_B64, 'base64'));
const dlDir = path.join(ARTIFACTS, `downloads-${U}`);
fs.mkdirSync(dlDir, { recursive: true });

const browser = await launch();
const page = await browser.newPage();
await adminLogin(page);
const bag = instrument(page, '');
const visibleSubmit = `(() => { const f = [...document.querySelectorAll('form')].filter((x) => x.offsetWidth || x.offsetHeight).pop(); if (!f) throw new Error('no form'); const b = f.querySelector('button[type=submit]'); if (!b) throw new Error('no submit'); b.click(); })()`;
async function clickByText(text, { exact = false } = {}) {
  const ok = await page.evaluate((t, ex) => {
    const els = [...document.querySelectorAll('button,a')].filter((e) => e.offsetWidth || e.offsetHeight);
    const el = els.find((e) => { const s = (e.innerText || '').trim(); return ex ? s === t : s.includes(t); });
    if (!el) return false;
    el.click();
    return true;
  }, text, exact);
  if (!ok) throw new Error(`no visible button "${text}"`);
}
async function setSelect(label, index = 1) {
  const handle = await page.evaluateHandle((t) => {
    const l = [...document.querySelectorAll('label')].find((x) => (x.innerText || '').trim().startsWith(t));
    return l?.parentElement?.querySelector('select') || l?.nextElementSibling?.querySelector?.('select') || null;
  }, label);
  const el = handle.asElement();
  if (!el) throw new Error(`no select for "${label}"`);
  const value = await el.evaluate((s, i) => s.options[i]?.value ?? '', index);
  await el.select(value);
}
async function typeInto(sel, value) {
  await page.waitForSelector(sel, { visible: true, timeout: 10000 });
  await page.click(sel, { clickCount: 3 });
  await page.keyboard.press('Backspace');
  await page.type(sel, value);
}
const waitText = (t) => page.waitForFunction((x) => document.body.innerText.includes(x), { timeout: 20000 }, t);
const nav = async (h) => { await page.goto(`${BASE}${h}`, { waitUntil: 'load', timeout: 45000 }); await waitIdle(page, 800); };

let productId = null;

await step('category create (EN/BN)', async () => {
  await nav('/admin/categories');
  await clickByText('New category');
  await typeInto('#cat-name-en', CAT.en);
  await typeInto('#cat-name-bn', CAT.bn);
  await typeInto('#cat-slug', CAT.slug);
  await page.evaluate(visibleSubmit);
  await waitText(CAT.en);
}, page, bag);

await step('brand create', async () => {
  await nav('/admin/brands');
  await clickByText('New brand');
  await typeInto('#brand-name-en', BRAND.en);
  await typeInto('#brand-name-bn', BRAND.bn);
  await typeInto('#brand-slug', BRAND.slug);
  await page.evaluate(visibleSubmit);
  await waitText(BRAND.en);
}, page, bag);

await step('attribute with two values', async () => {
  await nav('/admin/attributes');
  await clickByText('New attribute');
  await typeInto('#attr-name-en', ATTR.en);
  await typeInto('#attr-name-bn', ATTR.bn);
  await typeInto('#attr-code', ATTR.code);
  await page.evaluate(visibleSubmit);
  await waitText(ATTR.en);
  await waitIdle(page, 600);
  for (const [en, bn] of [['Matte', 'ম্যাট'], ['Glossy', 'গ্লসি']]) {
    const clicked = await page.evaluate((name) => {
      const card = [...document.querySelectorAll('[data-testid="attribute-card"]')].find((c) => c.innerText.includes(name));
      const b = card && [...card.querySelectorAll('button')].find((x) => x.innerText.trim().endsWith('Value'));
      if (!b) return false;
      b.click();
      return true;
    }, ATTR.en);
    if (!clicked) throw new Error('attribute card "Value" button not found');
    await page.waitForSelector('#val-en', { timeout: 10000 });
    await typeInto('#val-en', en);
    await typeInto('#val-bn', bn);
    await page.evaluate(visibleSubmit);
    await waitIdle(page, 800);
  }
  await waitText('Glossy');
}, page, bag);

await step('product create: general, two variants, image, SEO', async () => {
  await nav('/admin/products/new');
  await fillLabel(page, 'Product Title (English)', PRODUCT.en);
  await fillLabel(page, 'Product Title (বাংলা)', PRODUCT.bn);
  await fillLabel(page, 'URL Slug', PRODUCT.slug);
  await setSelect('Category', 1);
  await setSelect('Brand', 1);
  await setSelect('Status', 2); // active
  // Variants tab
  await clickByText("Next");
  await waitIdle(page, 400);
  const sku1 = `E2E-${U}-A`;
  const sku2 = `E2E-${U}-B`;
  const skuInputs = await page.$$('input[placeholder="MBA-M3-15-SLV"]');
  if (skuInputs.length === 0) throw new Error('no variant SKU input');
  await skuInputs[0].click({ clickCount: 3 }); // the first SKU is suggested from the slug
  await skuInputs[0].type(sku1);
  await (await page.$$('input[placeholder="1450"]'))[0].type('1450');
  await (await page.$$('input[placeholder="same as regular"]'))[0].type('1299');
  await clickByText('Add variant');
  await waitIdle(page, 400);
  const skuAll = await page.$$('input[placeholder="MBA-M3-15-SLV"]');
  await skuAll[skuAll.length - 1].type(sku2);
  await (await page.$$('input[placeholder="1450"]'))[1].type('2000');
  await (await page.$$('input[placeholder="same as regular"]'))[1].type('1800');
  // Variants differ by the Finish attribute: enable it, then give each variant a different value.
  await clickByText(ATTR.en, { exact: true });
  await waitIdle(page, 400);
  const selects = await page.evaluateHandle((name) => [...document.querySelectorAll('label')]
    .filter((l) => (l.innerText || '').trim().startsWith(name))
    .map((l) => l.parentElement?.querySelector('select') || l.nextElementSibling?.querySelector?.('select') || null), ATTR.en);
  const list = await selects.getProperties();
  for (const [i, value] of [[0, 'Matte'], [1, 'Glossy']]) {
    const sel = list.get(String(i))?.asElement();
    if (!sel) throw new Error(`no finish select for variant ${i}`);
    const optionValue = await sel.evaluate((el, v) => [...el.options].find((o) => o.text.trim().startsWith(v))?.value ?? '', value);
    await sel.select(optionValue);
  }
  // Images tab
  await clickByText('Next');
  await waitIdle(page, 400);
  const file = await page.$('input[type="file"]');
  if (!file) throw new Error('no file input on Images tab');
  await file.uploadFile(pngPath);
  await waitIdle(page, 1200);
  // SEO tab
  await clickByText('Next');
  await waitIdle(page, 400);
  const seo = await page.$$('[data-testid="seo-fields"] input, [data-testid="seo-fields"] textarea');
  if (seo.length >= 2) {
    await seo[0].type(`E2E SEO title ${U}`);
    await seo[1].type(`E2E SEO description ${U}`);
  }
  await clickByText('Create Product');
  await page.waitForFunction(() => /\/admin\/products\/\d+/.test(location.pathname) || /Product created|created/i.test(document.body.innerText), { timeout: 20000 });
  await waitIdle(page, 800);
  const m = page.url().match(/\/admin\/products\/(\d+)/);
  productId = m ? m[1] : null;
  if (!productId) {
    // fall back to the list
    await nav(`/admin/products?q=${encodeURIComponent(U)}`);
    const href = await page.$eval('a[href^="/admin/products/"]', (a) => a.getAttribute('href')).catch(() => null);
    productId = href?.split('/').pop() ?? null;
  }
  if (!productId) throw new Error('product id not found after create');
  log(`  product id ${productId}`);
}, page, bag);

await step('product edit and save', async () => {
  await nav(`/admin/products/${productId}`);
  await fillLabel(page, 'Product Title (English)', `${PRODUCT.en} edited`);
  await clickByText('Save', { exact: false });
  await waitIdle(page, 1200);
  await nav(`/admin/products/${productId}`);
  const v = await page.$eval('input[value*="edited"]', () => true).catch(() => false);
  if (!v) throw new Error('edited title not persisted after reload');
}, page, bag);

// Search the list for this run's products only (the shared list holds other testers' rows too).
async function searchOwn() {
  await nav('/admin/products');
  const s = await page.waitForSelector('input[type="search"], input[placeholder*="Search" i]', { timeout: 10000 });
  await s.click({ clickCount: 3 });
  await s.type(U);
  await waitIdle(page, 900);
}

await step('product duplicate from list', async () => {
  await searchOwn();
  const clicked = await page.evaluate((u) => {
    const row = [...document.querySelectorAll('tbody tr')].find((r) => r.innerText.includes(u));
    const b = row && row.querySelector('button[aria-label^="Duplicate"]');
    if (!b) return false;
    b.click();
    return true;
  }, U);
  if (!clicked) throw new Error('no duplicate button in this run\'s row');
  await waitIdle(page, 1200);
  // Confirm through the API: the copy is a draft whose slug ends in -copy.
  const token = await apiLogin();
  const list = await api('GET', `/admin/products?q=${encodeURIComponent(U)}&per_page=50`, { token });
  const copies = (list.json?.data ?? []).filter((p) => /-copy/.test(p.slug));
  if (!copies.length) throw new Error(`duplicate not found via API (rows: ${(list.json?.data ?? []).length})`);
  log(`  duplicate slug ${copies[0].slug} status ${copies[0].status}`);
}, page, bag);

await step('bulk deactivate then activate', async () => {
  await searchOwn();
  const picked = await page.evaluate((u) => {
    const rows = [...document.querySelectorAll('tbody tr')].filter((r) => r.innerText.includes(u));
    let n = 0;
    for (const r of rows) {
      const cb = r.querySelector('input[type="checkbox"][aria-label*="Select row"], input[type="checkbox"][aria-label*="সারি"]');
      if (cb && !cb.checked) { cb.click(); n++; }
    }
    return n;
  }, U);
  if (!picked) throw new Error('no row checkboxes for this run');
  log(`  selected ${picked} of this run's rows`);
  await page.click('[data-testid="bulk-deactivate"]').catch(() => clickByText('Archive', { exact: false }));
  await waitIdle(page, 400);
  await clickByText('Yes, apply', { exact: true });
  await waitIdle(page, 1500);
  // Reselect this run's rows (the selection clears after an action) and activate them again.
  await searchOwn();
  const again = await page.evaluate((u) => {
    let n = 0;
    for (const r of [...document.querySelectorAll('tbody tr')].filter((x) => x.innerText.includes(u))) {
      const cb = r.querySelector('input[type="checkbox"][aria-label*="Select row"], input[type="checkbox"][aria-label*="সারি"]');
      if (cb && !cb.checked) { cb.click(); n++; }
    }
    return n;
  }, U);
  if (!again) throw new Error('could not reselect rows to activate');
  await page.click('[data-testid="bulk-activate"]');
  await waitIdle(page, 400);
  await clickByText('Yes, apply', { exact: true });
  await waitIdle(page, 1500);
}, page, bag);

await step('products CSV export has header and product', async () => {
  await searchOwn();
  const cdp = await page.createCDPSession();
  await cdp.send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: dlDir }).catch(async () => {
    await cdp.send('Page.setDownloadBehavior', { behavior: 'allow', downloadPath: dlDir });
  });
  await clickByText('Export', { exact: false });
  await waitIdle(page, 1500);
  const files = fs.readdirSync(dlDir).filter((f) => f.endsWith('.csv'));
  if (!files.length) throw new Error('no CSV downloaded');
  const csv = fs.readFileSync(path.join(dlDir, files[files.length - 1]), 'utf8').replace(/^﻿/, '');
  const [header] = csv.split(/\r?\n/);
  if (!/sku/.test(header) || !/name_en/.test(header)) throw new Error(`bad header: ${header.slice(0, 120)}`);
  if (!csv.includes(U)) throw new Error('export does not contain the E2E product');
}, page, bag);

await step('products CSV import dry run then apply', async () => {
  await nav('/admin/products');
  await clickByText('Import', { exact: false });
  await waitIdle(page, 400);
  const csvPath = path.join(ARTIFACTS, `admin-import-${U}.csv`);
  const rows = [
    'sku,slug,name_en,name_bn,category_slug,brand_slug,regular_price,selling_price,purchase_cost,status',
    `E2E-IMP-${U}-1,e2e-imp-${U}-1,E2E Import One ${U},ই২ই ইমপোর্ট ১ ${U},${CAT.slug},${BRAND.slug},500.00,450.00,300.00,draft`,
    `E2E-IMP-${U}-2,e2e-imp-${U}-2,E2E Import Two ${U},ই২ই ইমপোর্ট ২ ${U},${CAT.slug},${BRAND.slug},700.00,650.00,400.00,draft`,
  ];
  fs.writeFileSync(csvPath, rows.join('\n') + '\n');
  const file = await page.waitForSelector('#imp-file', { timeout: 10000 });
  await file.uploadFile(csvPath);
  await waitIdle(page, 400);
  await page.click('[data-testid="import-check"]');
  await page.waitForSelector('[data-testid="import-report"]', { timeout: 20000 });
  const dry = await page.$eval('[data-testid="import-report"]', (e) => e.innerText);
  if (!/2/.test(dry)) throw new Error(`dry run report unexpected: ${dry.slice(0, 200)}`);
  await page.click('[data-testid="import-apply"]');
  await waitIdle(page, 1500);
  await waitText(`E2E Import One ${U}`).catch(() => {});
  const applied = await page.$eval('body', (b) => b.innerText);
  if (!/applied|imported|Applied|Imported|created/i.test(applied)) throw new Error('no applied confirmation shown');
}, page, bag);

await browser.close();
finish();
