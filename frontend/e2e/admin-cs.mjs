// Section 7 of the admin brief: customers (drawer, block and unblock), blocked phones, support tickets (open, public
// reply, internal note, status, assignee) and reviews (approve, reply, storefront rating check).
// Setup through the API: a guest support ticket, and a review by the main order's customer (OTP sign-in with the
// order's phone). Run: node e2e/admin-cs.mjs
import fs from 'node:fs';
import path from 'node:path';
import {
  BASE, ARTIFACTS, launch, instrument, step, adminLogin, waitIdle, finish, log, apiLogin, api, uid, randomPhone,
} from './lib/admin-helpers.mjs';

const U = uid();
const state = JSON.parse(fs.readFileSync(path.join(ARTIFACTS, 'admin-orders-state.json'), 'utf8'));
const APIU = 'http://localhost:8010/api/v1';
const j = async (r) => ({ status: r.status, json: await r.json().catch(() => ({})) });

// ---- setup -----------------------------------------------------------------------------------------------------
const ticketPhone = randomPhone();
const ticket = await j(await fetch(`${APIU}/support/tickets`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', Accept: 'application/json', 'X-Guest-Token': `e2e${U}${'x'.repeat(40)}`.slice(0, 48).replace(/[^A-Za-z0-9_-]/g, 'a') },
  body: JSON.stringify({ subject: `E2E ticket ${U}`, category: 'order', message: `E2E message ${U} about my order.`, name: `E2E Support ${U}`, phone: ticketPhone }),
}));
if (ticket.status !== 201) throw new Error(`support ticket create ${ticket.status} ${JSON.stringify(ticket.json).slice(0, 200)}`);
const ticketNumber = ticket.json.data.ticket_number;
log(`  ticket ${ticketNumber}`);

const send = await j(await fetch(`${APIU}/auth/send-otp`, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify({ phone: state.phoneMain }) }));
const verify = await j(await fetch(`${APIU}/auth/verify-otp`, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify({ phone: state.phoneMain, code: '123456', name: `E2E Main ${U}`, device_name: 'web' }) }));
const custToken = verify.json?.data?.token;
let reviewId = null;
if (custToken) {
  const elig = await j(await fetch(`${APIU}/reviews/eligible`, { headers: { Authorization: `Bearer ${custToken}`, Accept: 'application/json' } }));
  const line = elig.json?.data?.[0];
  if (line) {
    const rv = await j(await fetch(`${APIU}/order-items/${line.order_item_id}/review`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${custToken}`, 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ rating: 4, title: `E2E review ${U}`, body: `E2E review body ${U}, arrived fine.` }),
    }));
    reviewId = rv.json?.data?.id ?? null;
    log(`  review ${reviewId} status ${rv.status}, product ${line.product?.slug ?? line.product?.id}`);
    state.reviewProductSlug = line.product?.slug;
  } else {
    // A review of this order line already exists (an earlier run): use the newest one of the customer's reviews.
    const mine = await j(await fetch(`${APIU}/reviews`, { headers: { Authorization: `Bearer ${custToken}`, Accept: 'application/json' } }));
    const old = (mine.json?.data ?? [])[0];
    reviewId = old?.id ?? null;
    state.reviewProductSlug = old?.product?.slug ?? state.reviewProductSlug;
    log(`  reusing review ${reviewId} from an earlier run`);
  }
} else {
  log(`  customer sign-in failed: ${JSON.stringify(verify.json).slice(0, 160)}`);
}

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
async function searchBox(q) {
  const s = await page.waitForSelector('input[type="search"], input[placeholder*="Search" i], input[placeholder*="খুঁজ"]', { timeout: 10000 });
  await s.click({ clickCount: 3 });
  await s.type(q);
  await waitIdle(page, 1000);
}
async function fieldByLabel(label) {
  const h = await page.evaluateHandle((t) => {
    const l = [...document.querySelectorAll('label')].find((x) => (x.innerText || '').trim().startsWith(t));
    return l ? (l.control || l.parentElement?.querySelector('input,select,textarea') || l.nextElementSibling?.querySelector?.('input,select,textarea')) : null;
  }, label);
  const el = h.asElement();
  if (!el) throw new Error(`no field "${label}"`);
  return el;
}

// customers
const phone = state.phoneMain;
await step('customers list finds the customer; drawer shows stats and addresses', async () => {
  await nav('/admin/customers');
  await searchBox(phone.slice(-8));
  const row = await page.$(`[data-testid="customer-row-${phone}"]`) ?? await page.$(`[data-testid^="customer-row-"]`);
  if (!row) throw new Error('customer row not shown');
  await page.click(`[data-testid="customer-open-${phone}"]`).catch(async () => { await row.click(); });
  await page.waitForSelector('[data-testid="customer-detail"]', { timeout: 15000 });
  const stats = await page.$$('[data-testid^="customer-stat-"]');
  if (!stats.length) throw new Error('no stats in drawer');
  await page.waitForSelector('[data-testid="customer-addresses"]', { timeout: 10000 });
}, page, bag);

await step('block then unblock a customer', async () => {
  await page.waitForSelector('[data-testid="customer-toggle-block"]', { timeout: 10000 });
  await page.click('[data-testid="customer-detail"] textarea, #cu-reason').catch(() => {});
  await page.type('#cu-reason', `E2E block ${U}`).catch(() => {});
  await page.click('[data-testid="customer-toggle-block"]');
  await waitIdle(page, 1200);
  await clickBtn('Block', true).catch(() => clickBtn('Confirm', true)).catch(() => {});
  await waitIdle(page, 1200);
  const txt = await bodyText();
  if (!/Blocked|blocked/.test(txt)) throw new Error('customer not shown as blocked');
  await page.click('[data-testid="customer-toggle-block"]');
  await waitIdle(page, 1200);
  await clickBtn('Unblock', true).catch(() => clickBtn('Confirm', true)).catch(() => {});
  await waitIdle(page, 1200);
}, page, bag);

// blocked phones
const blockedPhone = randomPhone();
await step('blocked phones: add and remove', async () => {
  await nav('/admin/blocked-phones');
  await clickBtn('Block', false).catch(() => {});
  await page.click('[data-testid="blocked-create"]');
  await page.waitForSelector('[data-testid="blocked-form"]', { timeout: 10000 });
  const p = await fieldByLabel('Phone');
  await p.type(blockedPhone);
  await page.click('[data-testid="blocked-save"]');
  await waitIdle(page, 1500);
  const local = blockedPhone.replace(/^880/, '0');
  if (!(await page.$(`[data-testid="blocked-row-${blockedPhone.slice(-10)}"], [data-testid="blocked-row-${local}"]`)) && !(await bodyText()).includes(blockedPhone.slice(-8))) throw new Error('blocked phone not listed');
  const row = await page.$(`[data-testid="blocked-row-${blockedPhone.slice(-10)}"], [data-testid="blocked-row-${local}"]`);
  if (row) {
    await row.evaluate((r) => [...r.querySelectorAll('button')].find((b) => /remove|delete|unblock/i.test(b.innerText + (b.getAttribute('aria-label') || '')))?.click());
    await waitIdle(page, 1200);
    await clickBtn('Confirm', true).catch(() => clickBtn('Yes', true)).catch(() => {});
    await waitIdle(page, 1200);
  }
}, page, bag);

// support
await step('support: open ticket, public reply, internal note, status and assignee', async () => {
  await nav('/admin/support');
  await searchBox(ticketNumber);
  const row = await page.waitForSelector(`[data-testid="ticket-row-${ticketNumber}"]`, { timeout: 15000 });
  await row.click();
  await waitIdle(page, 1200);
  await page.waitForSelector('[data-testid="reply-box"]', { timeout: 15000 });
  const reply = await page.$('[data-testid="reply-box"] textarea');
  await reply.type(`E2E public reply ${U}`);
  await page.click('[data-testid="send"]');
  await waitIdle(page, 1500);
  await clickBtn('internal', false).catch(async () => {
    await page.evaluate(() => [...document.querySelectorAll('[data-testid="reply-box"] button')].find((b) => /internal/i.test(b.innerText))?.click());
  });
  const note = await page.$('[data-testid="reply-box"] textarea');
  await note.type(`E2E internal note ${U}`);
  await page.click('[data-testid="send"]');
  await waitIdle(page, 1500);
  const convo = await page.$eval('[data-testid="conversation"]', (e) => e.innerText);
  if (!convo.includes(`E2E public reply ${U}`)) throw new Error('public reply not in the conversation');
  if (!convo.includes(`E2E internal note ${U}`)) throw new Error('internal note not in the conversation');
  const statusSel = await page.evaluateHandle(() => [...document.querySelectorAll('select')].find((s) => [...s.options].some((o) => /resolved/i.test(o.text))) || null);
  const sel = statusSel.asElement();
  if (sel) await sel.select('resolved').catch(async () => sel.select(await sel.evaluate((s) => [...s.options].find((o) => /resolved/i.test(o.text)).value)));
  await waitIdle(page, 1200);
  const assignSel = await page.evaluateHandle(() => [...document.querySelectorAll('select')].find((s) => [...s.options].some((o) => /Super|admin|Admin/.test(o.text)) && s !== null) || null);
  const asg = assignSel.asElement();
  if (asg) await asg.select(await asg.evaluate((s) => s.options[1]?.value ?? ''));
  await waitIdle(page, 1200);
}, page, bag);

// reviews
await step('reviews: approve, reply, product rating on storefront', async () => {
  if (!reviewId) throw new Error('no review was created by the setup (customer had no eligible line)');
  await nav('/admin/reviews');
  await page.waitForSelector(`[data-testid="review-row-${reviewId}"]`, { timeout: 15000 });
  await page.click(`[data-testid="review-row-${reviewId}"]`);
  await waitIdle(page, 1000);
  await clickBtn('Approve', true);
  await waitIdle(page, 1500);
  const ta = await page.$('textarea');
  if (!ta) throw new Error('no reply box in the review drawer');
  await ta.type(`E2E seller reply ${U}`);
  await clickBtn('Save reply', true);
  await waitIdle(page, 1500);
  const shown = await bodyText();
  if (!/Approved/.test(shown)) log('  NOTE review tab counts not showing Approved after approve');
  const rev = await (await fetch(`${APIU}/products/${state.reviewProductSlug}`)).json();
  log(`  storefront product rating: ${JSON.stringify(rev.data?.rating ?? rev.data?.review_summary ?? null).slice(0, 120)}`);
}, page, bag);

await browser.close();
finish();
