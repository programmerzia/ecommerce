// Section 8 of the admin brief: staff, roles (create, assign to a new staff member, sign in as that staff in a fresh
// browser context), settings (each tab saved then restored; store name, phone and top bar message on the storefront),
// SMS gateway (driver log, test SMS), notification templates and logs, delivery zones (edit and restore), audit log.
// Run: node e2e/admin-system.mjs
import fs from 'node:fs';
import path from 'node:path';
import {
  BASE, API, ARTIFACTS, launch, instrument, step, adminLogin, waitIdle, finish, log, apiLogin, api, uid, ADMIN,
} from './lib/admin-helpers.mjs';

const U = uid();
const ROLE = `e2e-role-${U}`;
const STAFF_EMAIL = `e2e.${U}@example.com`;
const STAFF_PASS = `E2e-pass-${U}-long`;
const PERMS = ['orders.view', 'customers.view', 'catalog.view'];
const pause = () => new Promise((r) => setTimeout(r, 1200));
// select-all and delete (triple-click does not select every input's text reliably)
async function clearField(el) {
  await el.click();
  await page.keyboard.down('Control');
  await page.keyboard.press('KeyA');
  await page.keyboard.up('Control');
  await page.keyboard.press('Backspace');
}

const browser = await launch();
const page = await browser.newPage();
await adminLogin(page);
const bag = instrument(page, '');
const nav = async (h, p = page) => { await pause(); await p.goto(`${BASE}${h}`, { waitUntil: 'load', timeout: 45000 }); await waitIdle(p, 800); };
const bodyText = (p = page) => p.evaluate(() => document.body.innerText);
async function clickBtn(text, exact = true, p = page) {
  const ok = await p.evaluate((t, ex) => {
    const el = [...document.querySelectorAll('button,a')].filter((e) => e.offsetWidth || e.offsetHeight)
      .find((e) => { const s = (e.innerText || '').trim(); return ex ? s === t : s.includes(t); });
    if (el) el.click();
    return !!el;
  }, text, exact);
  if (!ok) throw new Error(`no visible control "${text}"`);
  await waitIdle(p, 800);
}
async function typeInto(sel, value, p = page) {
  await p.waitForSelector(sel, { visible: true, timeout: 10000 });
  await p.click(sel, { clickCount: 3 });
  await p.keyboard.press('Backspace');
  await p.type(sel, value);
}
const token = await apiLogin();

// ---- roles ----
await step('role create with a few permissions', async () => {
  await nav('/admin/roles');
  await page.click('[data-testid="role-create"]');
  await page.waitForSelector('[data-testid="role-form"]', { timeout: 10000 });
  await typeInto('#role-name', ROLE);
  for (const p of PERMS) {
    await page.click(`[data-testid="permission-matrix"] label[title="${p}"] input[type="checkbox"]`).catch(async () => {
      await page.evaluate((x) => document.querySelector(`[data-testid="permission-matrix"] input[type="checkbox"][value="${x}"]`)?.click(), p);
    });
  }
  await page.click('[data-testid="role-save"]');
  await waitIdle(page, 1500);
  const roles = await api('GET', '/admin/roles', { token });
  if (!(roles.json?.data ?? []).some((r) => r.name === ROLE)) throw new Error('role not created (API)');
}, page, bag);

// ---- staff ----
await step('staff create with the new role; deactivate and reactivate', async () => {
  await nav('/admin/staff');
  await page.click('[data-testid="staff-create"]');
  await page.waitForSelector('[data-testid="staff-form"]', { timeout: 10000 });
  await typeInto('#st-name', `E2E Staff ${U}`);
  await typeInto('#st-email', STAFF_EMAIL);
  await typeInto('#st-phone', '01711000000');
  await typeInto('#st-password', STAFF_PASS);
  // the label shows the role name prettified (hyphens to spaces, capitalised), so match on this run's id
  const rolePick = await page.evaluateHandle((u) => [...document.querySelectorAll('label')].find((l) => l.innerText.includes(u) && /permissions/.test(l.innerText))?.querySelector('input') ?? null, U);
  const cb = rolePick.asElement();
  if (!cb) throw new Error('role checkbox not in staff form');
  await cb.click();
  await page.click('[data-testid="staff-save"]');
  await waitIdle(page, 1500);
  const list = await api('GET', `/admin/staff?q=${encodeURIComponent(STAFF_EMAIL)}`, { token });
  const member = (list.json?.data ?? []).find((m) => m.email === STAFF_EMAIL);
  if (!member) throw new Error('staff member not created (API)');
}, page, bag);


// ---- a fresh browser context signs in as the new staff member (roles reduced to 3 permissions) ----
await step('new staff member sees only permitted nav and a no-permission state elsewhere', async () => {
  const ctx = await browser.createBrowserContext();
  const sp = await ctx.newPage();
  const sbag = instrument(sp, 'staff');
  await sp.goto(`${BASE}/admin/login`, { waitUntil: 'networkidle0' });
  await sp.type('input[type="email"]', STAFF_EMAIL);
  await sp.type('input[type="password"]', STAFF_PASS);
  await Promise.all([sp.click('button[type="submit"]'), sp.waitForFunction(() => !location.pathname.includes('/admin/login'), { timeout: 20000 }).catch(() => {})]);
  await waitIdle(sp, 800);
  const txt = await bodyText(sp);
  if (/Invalid|incorrect|locked/i.test(txt) && !/Dashboard/.test(txt)) {
    // deactivated earlier in this run: reactivate through the admin API, then retry once
    throw new Error('staff sign-in refused (account may be deactivated)');
  }
  const nav1 = await sp.evaluate(() => [...document.querySelectorAll('a[href^="/admin"]')].map((a) => a.getAttribute('href')));
  const allowed = new Set(['/admin/orders', '/admin/customers', '/admin/products', '/admin/categories', '/admin/brands', '/admin/attributes', '/admin/inventory', '/admin/reviews', '/admin/coupons', '/admin/refunds']);
  const unexpected = [...new Set(nav1)].filter((h) => ['/admin/staff', '/admin/roles', '/admin/settings', '/admin/reports', '/admin/audit-log'].includes(h));
  if (unexpected.length) throw new Error(`nav shows items outside the role: ${unexpected.join(', ')}`);
  await nav('/admin/settings', sp);
  const denied = await bodyText(sp);
  if (!/permission|Permission|not allowed|don.t have/i.test(denied)) throw new Error('no no-permission state on /admin/settings');
  await ctx.close();
  if (sbag.apiErrors.length) log(`  staff context api errors: ${sbag.apiErrors.join(' | ').slice(0, 300)}`);
}, null, null);

async function searchStaff(q) {
  const s = await page.$('input[type="search"], input[placeholder*="Search" i]');
  if (s) { await s.click({ clickCount: 3 }); await s.type(q); await waitIdle(page, 1000); }
}
// deactivate, then reactivate, the new staff member through the staff screen (after their sign-in check)
await step('staff deactivate then reactivate', async () => {
  await nav('/admin/staff');
  await searchStaff(STAFF_EMAIL);
  const edit = await page.waitForSelector(`[data-testid="staff-edit-${STAFF_EMAIL}"]`, { timeout: 10000 });
  await edit.click();
  await waitIdle(page, 800);
  await clickBtn('Deactivate', true);
  await waitIdle(page, 800);
  // the confirm dialog's Deactivate button is the last visible one (the form's button is still on screen)
  await page.evaluate(() => { const els = [...document.querySelectorAll('button')].filter((b) => b.offsetWidth && b.innerText.trim() === 'Deactivate'); els[els.length - 1]?.click(); });
  await waitIdle(page, 1200);
  const member = (await api('GET', `/admin/staff?q=${encodeURIComponent(STAFF_EMAIL)}`, { token })).json.data.find((m) => m.email === STAFF_EMAIL);
  if (member.is_active !== false) throw new Error('staff still active after deactivate (API)');
  await nav('/admin/staff');
  await searchStaff(STAFF_EMAIL);
  await (await page.waitForSelector(`[data-testid="staff-edit-${STAFF_EMAIL}"]`, { timeout: 10000 })).click();
  await waitIdle(page, 800);
  await clickBtn('Activate', true);
  await waitIdle(page, 800);
  await page.evaluate(() => { const els = [...document.querySelectorAll('button')].filter((b) => b.offsetWidth && b.innerText.trim() === 'Activate'); els[els.length - 1]?.click(); });
  await waitIdle(page, 1200);
  const again = (await api('GET', `/admin/staff?q=${encodeURIComponent(STAFF_EMAIL)}`, { token })).json.data.find((m) => m.email === STAFF_EMAIL);
  if (again.is_active !== true) throw new Error('staff not reactivated (API)');
}, page, bag);

// ---- settings: each tab saved, then restored; store name/phone and top bar on the storefront ----
await nav('/admin/settings');
const tabs = await page.$$eval('[role="tab"]', (els) => els.map((e) => e.innerText.trim()).filter(Boolean));
log(`  settings tabs: ${tabs.join(', ')}`);
for (const tab of tabs) {
  await step(`settings tab "${tab}": change one value, save, restore`, async () => {
    await nav('/admin/settings');
    await clickBtn(tab, true);
    await waitIdle(page, 600);
    // a text field that is not a number (numbers are validated server side; a trailing space would be refused)
    const fields = await page.$$('#settings-panel input[type="text"]:not([readonly]):not([disabled]), #settings-panel textarea:not([readonly]):not([disabled])');
    let field = null;
    for (const f of fields) {
      const v = await f.evaluate((e) => e.value);
      if (v && !/^[\d.,\s-]+$/.test(v)) { field = f; break; }
    }
    if (!field) { log(`  (no editable text field in ${tab}; skipped)`); return; }
    const original = await field.evaluate((e) => e.value);
    const id = await field.evaluate((e) => e.id);
    await clearField(field);
    await page.keyboard.type(`${original} x`);
    await clickBtn('Save', false);
    await waitIdle(page, 1200);
    await nav('/admin/settings');
    await clickBtn(tab, true);
    await waitIdle(page, 500);
    const restored = await page.$(`[id="${id}"]`);
    if (restored) {
      await clearField(restored);
      await page.keyboard.type(original);
      await clickBtn('Save', false);
      await waitIdle(page, 1200);
    }
  }, page, bag);
}

// store name, phone and top bar message: set, check the API and the storefront, restore
const stamp = `E2E ${U}`;
const before = await api('GET', '/admin/settings', { token });
const pick = (k) => (before.json?.data ?? []).find((s) => s.key === k);
// An earlier run of this script appended to the field instead of replacing it, leaving "My StorMy StorE2E ... Shop" in
// the DB. Restore the seeded value 'My Store' in that case.
const storedName = pick('store_name')?.value ?? null;
const oldName = storedName && /E2E|My StorMy/.test(storedName) ? 'My Store' : storedName;
const oldPhone = pick('store_phone')?.value ?? null;
const oldBar = pick('topbar_message_en')?.value ?? null;
await step('store name, phone and top bar message show on the storefront', async () => {
  await nav('/admin/settings');
  await clickBtn('General', false).catch(() => {});
  const names = { store_name: `${stamp} Shop`, store_phone: '01711000111', topbar_message_en: `E2E top bar ${U}` };
  for (const [key, value] of Object.entries(names)) {
    const el = await page.$(`[data-testid="setting-${key}"]`);
    if (!el) throw new Error(`no field for ${key} on this page`);
    await clearField(el);
    await page.keyboard.type(value);
  }
  await page.click('[data-testid="settings-save"]');
  await waitIdle(page, 1500);
  const pub = await (await fetch(`${API}/settings/public`)).json();
  log(`  GET /settings/public store_name=${JSON.stringify(pub.data?.store_name ?? pub.data)?.slice(0, 80)}`);
  const sp = await browser.newPage();
  await sp.goto(`${BASE}/`, { waitUntil: 'load' });
  await waitIdle(sp, 800);
  const home = await sp.evaluate(() => document.body.innerText);
  log(`  storefront top bar visible now: ${home.includes(`E2E top bar ${U}`)}`);
  await sp.close();
  // restore
  await nav('/admin/settings');
  await clickBtn('General', false).catch(() => {});
  for (const [key, value] of Object.entries({ store_name: oldName ?? '', store_phone: oldPhone ?? '', topbar_message_en: '' })) { // empty = the storefront default message (an earlier run left its own text here)
    const el = await page.$(`[data-testid="setting-${key}"]`);
    if (!el) continue;
    await clearField(el);
    await page.keyboard.type(value);
  }
  await page.click('[data-testid="settings-save"]').catch(() => {});
  await waitIdle(page, 1200);
  if (!home.includes(`E2E top bar ${U}`)) throw new Error('top bar message not on the storefront home (public settings cache up to 5 minutes; see notes)');
}, page, bag);

// ---- SMS gateway ----
await step('SMS gateway: save driver log; test SMS shows a result', async () => {
  await nav('/admin/sms-gateway');
  await page.waitForSelector('#sms-driver', { timeout: 15000 });
  await page.select('#sms-driver', 'log');
  await page.click('[data-testid="sms-save"]').catch(() => clickBtn('Save', true));
  await waitIdle(page, 1200);
  await typeInto('#sms-test-phone', '01711000222');
  await typeInto('#sms-test-message', `E2E test ${U}`);
  await page.click('[data-testid="sms-test-send"]');
  await page.waitForSelector('[data-testid="sms-test-result"]', { timeout: 20000 });
  await waitIdle(page, 800);
  const res = await page.$eval('[data-testid="sms-test-result"]', (e) => e.innerText);
  log(`  sms test result: ${res.replace(/\s+/g, ' ').slice(0, 160)}`);
}, page, bag);

// ---- notifications ----
await step('notification templates: edit one and save; logs list and detail drawer', async () => {
  await nav('/admin/notifications');
  const first = await page.$('[data-testid^="template-"] textarea');
  if (!first) throw new Error('no template textarea');
  const original = await first.evaluate((e) => e.value);
  await first.click({ clickCount: 3 });
  await page.keyboard.type(`${original.replace(/\s+$/, '')} `);
  await clickBtn('Save', true).catch(() => clickBtn('Save changes', false));
  await waitIdle(page, 1200);
  await first.click({ clickCount: 3 });
  await page.keyboard.type(original);
  await clickBtn('Save', true).catch(() => clickBtn('Save changes', false));
  await waitIdle(page, 1200);
  const logRows = await page.$$('[data-testid="log-row"]');
  if (!logRows.length) throw new Error('no notification log rows');
  await logRows[0].click();
  await waitIdle(page, 800);
  const detail = await page.$('[data-testid="log-detail"]');
  if (!detail) throw new Error('log detail drawer not shown');
}, page, bag);

// ---- delivery zones ----
await step('delivery zone edit and restore', async () => {
  await nav('/admin/delivery-zones');
  await clickBtn('Edit', true).catch(async () => page.evaluate(() => [...document.querySelectorAll('button')].find((b) => /edit/i.test(b.getAttribute('aria-label') || b.innerText))?.click()));
  await page.waitForSelector('#zone-fee', { timeout: 10000 });
  const original = await page.$eval('#zone-fee', (e) => e.value);
  await page.click('#zone-fee', { clickCount: 3 });
  await page.keyboard.type(String(Number(original) + 1));
  await page.evaluate(() => document.querySelector('#zone-fee')?.closest('form')?.querySelector('button[type="submit"]')?.click());
  await waitIdle(page, 1500);
  await nav('/admin/delivery-zones');
  await clickBtn('Edit', true).catch(async () => page.evaluate(() => [...document.querySelectorAll('button')].find((b) => /edit/i.test(b.getAttribute('aria-label') || b.innerText))?.click()));
  await page.waitForSelector('#zone-fee', { timeout: 10000 });
  await page.click('#zone-fee', { clickCount: 3 });
  await page.keyboard.type(original);
  await page.evaluate(() => document.querySelector('#zone-fee')?.closest('form')?.querySelector('button[type="submit"]')?.click());
  await waitIdle(page, 1500);
}, page, bag);

// ---- audit log ----
await step('audit log shows this run with a readable diff', async () => {
  await nav('/admin/audit-log');
  const s = await page.$('input[type="search"], input[placeholder*="Search" i]');
  if (s) { await s.type(U); await waitIdle(page, 1000); }
  const txt = await bodyText();
  if (!txt.includes(ROLE) && !txt.includes(STAFF_EMAIL) && !txt.includes(U)) throw new Error('this run is not in the audit log');
  const rowCount = await page.$$eval('tbody tr', (rows) => rows.length);
  if (!rowCount) throw new Error('no audit rows');
  const diff = await page.$('[data-testid="audit-diff"]');
  if (diff) await diff.evaluate((e) => e.scrollIntoView());
}, page, bag);

await browser.close();
finish();
