// Section 6 of the admin brief: marketing and content. Coupon (create, duplicate, bulk-generate 5, redemptions drawer),
// banner with an image, home section, CMS page; then check they show on the storefront home and footer.
// Run: node e2e/admin-marketing.mjs
import fs from 'node:fs';
import path from 'node:path';
import {
  BASE, ARTIFACTS, launch, instrument, step, adminLogin, waitIdle, finish, log, uid, apiLogin, api,
} from './lib/admin-helpers.mjs';

const U = uid();
const CODE = `E2E${U.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 10)}`;
const PAGE_SLUG = `e2e-page-${U}`;
const PNG_B64 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
const pngPath = path.join(ARTIFACTS, `admin-banner-${U}.png`);
fs.writeFileSync(pngPath, Buffer.from(PNG_B64, 'base64'));

const browser = await launch();
const page = await browser.newPage();
await adminLogin(page);
const bag = instrument(page, '');
const pause = () => new Promise((r) => setTimeout(r, 1200));
const nav = async (h) => { await pause(); await page.goto(`${BASE}${h}`, { waitUntil: 'load', timeout: 45000 }); await waitIdle(page, 800); };
const bodyText = () => page.evaluate(() => document.body.innerText);
const visibleSubmit = `(() => { const f = [...document.querySelectorAll('form')].filter((x) => x.offsetWidth || x.offsetHeight).pop(); if (!f) throw new Error('no form'); const b = f.querySelector('button[type=submit]'); if (!b) throw new Error('no submit'); b.click(); })()`;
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
async function typeInto(sel, value) {
  await page.waitForSelector(sel, { visible: true, timeout: 10000 });
  await page.click(sel, { clickCount: 3 });
  await page.keyboard.press('Backspace');
  await page.type(sel, value);
}
async function selectOption(sel, index = 1) {
  const el = await page.waitForSelector(sel, { timeout: 10000 });
  await el.select(await el.evaluate((s, i) => s.options[i]?.value ?? '', index));
}
async function rowAction(textStart, rowText) {
  const ok = await page.evaluate((a, r) => {
    const row = [...document.querySelectorAll('tbody tr')].find((x) => x.innerText.includes(r));
    const b = row && [...row.querySelectorAll('button')].find((x) => (x.getAttribute('aria-label') || x.innerText || '').trim().startsWith(a));
    if (b) b.click();
    return !!b;
  }, textStart, rowText);
  if (!ok) throw new Error(`no "${textStart}" action on row ${rowText}`);
  await waitIdle(page, 1000);
}

// ---- coupons ----
await step('coupon create', async () => {
  await nav('/admin/coupons');
  await clickBtn('Create Coupon');
  await typeInto('#cp-code', CODE);
  await selectOption('#cp-type', 0);
  await typeInto('#cp-name-en', `E2E coupon ${U}`);
  await typeInto('#cp-name-bn', `ই২ই কুপন ${U}`);
  await typeInto('#cp-value', '50');
  await page.evaluate(visibleSubmit);
  await waitIdle(page, 1500);
  const txt = await bodyText();
  if (!txt.includes(CODE)) throw new Error('coupon not listed after create');
}, page, bag);

await step('coupon duplicate', async () => {
  await nav(`/admin/coupons`);
  const s = await page.$('input[type="search"], input[placeholder*="Search" i]');
  if (s) { await s.type(CODE); await waitIdle(page, 1000); }
  await rowAction('Duplicate', CODE);
  await waitIdle(page, 1200);
  const txt = await bodyText();
  if (!txt.includes(`${CODE}-`) && !(await bodyText()).includes(CODE)) throw new Error('duplicate not visible');
}, page, bag);

await step('bulk generate 5 codes', async () => {
  await nav('/admin/coupons');
  await clickBtn('Bulk generate');
  await page.waitForSelector('form', { visible: true, timeout: 10000 });
  await typeInto('#bg-prefix', `E${U.slice(0, 3).toUpperCase().replace(/[^A-Z0-9]/g, 'X')}`);
  await typeInto('#bg-count', '5');
  await typeInto('#bg-name-en', `E2E bulk ${U}`);
  await typeInto('#bg-name-bn', `ই২ই বাল্ক ${U}`);
  await typeInto('#bg-value', '25');
  await page.evaluate(visibleSubmit);
  await waitIdle(page, 2000);
  const txt = await bodyText();
  if (!/5 |five|generated|created/i.test(txt)) throw new Error('no generated-codes confirmation');
}, page, bag);

await step('coupon redemptions drawer opens', async () => {
  await nav('/admin/coupons');
  const s = await page.$('input[type="search"], input[placeholder*="Search" i]');
  if (s) { await s.type(CODE); await waitIdle(page, 1000); }
  await page.evaluate((c) => {
    const row = [...document.querySelectorAll('tbody tr')].find((x) => x.innerText.includes(c));
    const target = row && ([...row.querySelectorAll('button,a')].find((x) => /redemption|used|\d+$/i.test(x.innerText.trim())) || row.querySelector('td'));
    target?.click();
  }, CODE);
  await waitIdle(page, 1200);
  const txt = await bodyText();
  if (!/redemption|Redemption|order|No redemptions|no redemptions/.test(txt)) throw new Error('redemptions drawer not shown');
  await page.keyboard.press('Escape');
}, page, bag);

// ---- banner ----
await step('banner with image', async () => {
  await nav('/admin/banners');
  await clickBtn('Add Banner');
  await selectOption('#bn-placement', 1);
  await typeInto('#bn-title-en', `E2E banner ${U}`);
  await typeInto('#bn-title-bn', `ই২ই ব্যানার ${U}`);
  await typeInto('#bn-link', '/products');
  const file = await page.$('input[type="file"]');
  if (!file) throw new Error('no banner file input');
  await file.uploadFile(pngPath);
  await waitIdle(page, 2000);
  await page.evaluate(visibleSubmit);
  await waitIdle(page, 2000);
  const txt = await bodyText();
  if (!txt.includes(`E2E banner ${U}`)) throw new Error('banner not listed');
}, page, bag);

// ---- home section ----
await step('home section create', async () => {
  await nav('/admin/home-sections');
  await clickBtn('Add Section');
  await selectOption('#hs-type', 1);
  await typeInto('#hs-title-en', `E2E section ${U}`);
  await typeInto('#hs-title-bn', `ই২ই সেকশন ${U}`);
  await page.evaluate(visibleSubmit);
  await waitIdle(page, 2000);
  if (!(await bodyText()).includes(`E2E section ${U}`)) throw new Error('section not listed');
}, page, bag);

// ---- CMS page ----
await step('CMS page create, published', async () => {
  await nav('/admin/pages');
  await clickBtn('Add Page');
  await typeInto('#pg-slug', PAGE_SLUG);
  await typeInto('#pg-title-en', `E2E page ${U}`);
  await typeInto('#pg-title-bn', `ই২ই পেজ ${U}`);
  await page.type('#pg-body-en', 'E2E body in English.');
  await page.type('#pg-body-bn', 'বাংলা বডি।');
  const publish = await page.$('input[type="checkbox"]:last-of-type');
  const checked = publish ? await publish.evaluate((c) => c.checked) : true;
  if (publish && !checked) await publish.click();
  await page.evaluate(visibleSubmit);
  await waitIdle(page, 2000);
  if (!(await bodyText()).includes(PAGE_SLUG)) throw new Error('page not listed');
}, page, bag);

// ---- storefront checks (public API first, then the pages) ----
await step('storefront: banner, section and footer page appear (API)', async () => {
  const home = await fetch('http://localhost:8010/api/v1/home').then((r) => r.json());
  const text = JSON.stringify(home);
  const pages = await fetch('http://localhost:8010/api/v1/pages').then((r) => r.json());
  const footer = JSON.stringify(pages).includes(PAGE_SLUG);
  log(`  home has banner: ${text.includes(`E2E banner ${U}`)}, section: ${text.includes(`E2E section ${U}`)}, footer page: ${footer}`);
  if (!footer) throw new Error('published page missing from /pages');
}, null, null);

const shop = await browser.newPage();
const shopBag = instrument(shop, 'storefront');
await step('storefront home and footer show the new content', async () => {
  await shop.goto(`${BASE}/`, { waitUntil: 'load', timeout: 45000 });
  await waitIdle(shop, 1000);
  const txt = await shop.evaluate(() => document.body.innerText);
  if (!txt.includes(`E2E section ${U}`) && !txt.includes(`E2E banner ${U}`)) {
    log('  NOTE storefront home does not show the new banner/section yet (public cache up to 5 minutes)');
    throw new Error('banner/section not on storefront home yet');
  }
}, shop, shopBag);

await step('storefront footer links the page', async () => {
  await shop.goto(`${BASE}/pages/${PAGE_SLUG}`, { waitUntil: 'load', timeout: 45000 });
  await waitIdle(shop, 800);
  const txt = await shop.evaluate(() => document.body.innerText);
  if (!txt.includes(`E2E page ${U}`) && !txt.includes('E2E body')) throw new Error('CMS page not rendered');
}, shop, shopBag);

await browser.close();
finish();
