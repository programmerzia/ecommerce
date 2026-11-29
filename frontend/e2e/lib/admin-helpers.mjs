// Shared helpers for the admin end-to-end scripts (prefix: admin-).
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
export const ARTIFACTS = path.resolve(here, '..', 'artifacts');
fs.mkdirSync(ARTIFACTS, { recursive: true });

export const BASE = process.env.E2E_BASE_URL || 'http://localhost:3000';
export const API = process.env.E2E_API_URL || 'http://localhost:8010/api/v1';
export const ADMIN = { email: process.env.E2E_ADMIN_EMAIL || 'admin@example.com', password: process.env.E2E_ADMIN_PASSWORD || 'change-me-now' };
export const TAG = 'E2E';

export const failures = [];
export const notes = [];

export function log(line) {
  console.log(line);
}

export async function launch() {
  return puppeteer.launch({
    executablePath: '/usr/bin/google-chrome',
    headless: 'new',
    args: ['--no-sandbox', '--disable-dev-shm-usage'],
    defaultViewport: { width: 1366, height: 900 },
  });
}

/**
 * Attaches collectors for console errors, uncaught page errors, failed requests and >=400 API responses.
 * `allow` is an array of regexes matched against "METHOD URL STATUS" lines for expected responses.
 */
export function instrument(page, label = '') {
  const bag = { consoleErrors: [], pageErrors: [], failedRequests: [], apiErrors: [], allow: [] };
  page.on('console', (m) => {
    if (m.type() === 'error') bag.consoleErrors.push(`${label} ${m.text()}`);
  });
  page.on('pageerror', (e) => bag.pageErrors.push(`${label} ${e.message}`));
  page.on('requestfailed', (r) => {
    const u = r.url();
    if (u.includes('_next/webpack-hmr')) return;
    if (u.includes('_rsc=') && r.failure()?.errorText === 'net::ERR_ABORTED') return; // navigation cancelled a prefetch
    bag.failedRequests.push(`${r.method()} ${u} ${r.failure()?.errorText ?? ''}`);
  });
  page.on('response', async (res) => {
    const u = res.url();
    if (!u.includes('/api/proxy') && !u.includes('/api/v1')) return;
    const status = res.status();
    if (status < 400) return;
    const req = res.request();
    const key = `${req.method()} ${u} ${status}`;
    if (bag.allow.some((re) => re.test(key))) return;
    let code = '';
    let message = '';
    try {
      const j = await res.json();
      code = j?.error?.code ?? j?.code ?? '';
      message = j?.error?.message ?? j?.message ?? '';
      const det = j?.error?.details ?? j?.errors;
      if (det) message += ' details=' + JSON.stringify(det).slice(0, 400);
    } catch {
      /* not json */
    }
    bag.apiErrors.push(`${key} code=${code} message=${message}`);
  });
  return bag;
}

export function drain(bag) {
  const out = [];
  for (const k of ['consoleErrors', 'pageErrors', 'failedRequests', 'apiErrors']) {
    out.push(...bag[k].map((x) => `${k}: ${x}`));
    bag[k].length = 0;
  }
  return out;
}

export async function step(name, fn, page, bag) {
  if (bag) drain(bag);
  try {
    await fn();
    const extra = bag ? drain(bag) : [];
    if (extra.length) {
      log(`FAIL ${name}: unexpected ${extra.join(' | ')}`);
      failures.push(`${name}: ${extra.join(' | ')}`);
      await shot(page, name);
    } else {
      log(`PASS ${name}`);
    }
  } catch (e) {
    const extra = bag ? drain(bag) : [];
    const msg = `${e.message.split('\n')[0]}${extra.length ? ' | ' + extra.join(' | ') : ''}`;
    log(`FAIL ${name}: ${msg}`);
    failures.push(`${name}: ${msg}`);
    if (page) {
      await shot(page, name);
      const hint = await page.evaluate(() => [...document.querySelectorAll('button,[role=alert],[role=status]')].map((b) => (b.innerText || '').trim()).filter(Boolean).slice(0, 60).join(' | ')).catch(() => '');
      log(`  url=${page.url()} visible: ${hint.slice(0, 700)}`);
    }
  }
}

export async function shot(page, name) {
  if (!page) return;
  try {
    const file = path.join(ARTIFACTS, `admin-${name.replace(/[^a-z0-9]+/gi, '-').slice(0, 80)}-${Date.now()}.png`);
    await page.screenshot({ path: file, fullPage: true });
    log(`  screenshot ${file}`);
  } catch {
    /* ignore */
  }
}

export function finish() {
  console.log(`\nSUMMARY: ${failures.length} failing step(s)`);
  process.exit(failures.length ? 1 : 0);
}

export async function waitIdle(page, ms = 800) {
  await page.waitForNetworkIdle({ idleTime: ms, timeout: 20000 }).catch(() => {});
}

export async function adminLogin(page) {
  await page.goto(`${BASE}/admin/login`, { waitUntil: 'networkidle0', timeout: 30000 });
  await page.waitForSelector('input[type="email"]', { timeout: 20000 });
  await page.type('input[type="email"]', ADMIN.email);
  await page.type('input[type="password"]', ADMIN.password);
  await Promise.all([
    page.click('button[type="submit"]'),
    page.waitForFunction(() => !location.pathname.includes('/admin/login'), { timeout: 20000 }),
  ]);
  await waitIdle(page);
}

/** Visible text of the element that matches selector, or null. */
export async function textOf(page, selector) {
  return page.$eval(selector, (el) => el.textContent).catch(() => null);
}

/** Click the first element whose trimmed text equals (or contains, if partial) the given text. */
export async function clickText(page, text, { partial = false, selector = 'button,a' } = {}) {
  const handle = await page.evaluateHandle(
    (t, p, sel) => {
      const els = [...document.querySelectorAll(sel)];
      return els.find((el) => {
        const s = (el.innerText || el.textContent || '').trim();
        return p ? s.includes(t) : s === t;
      }) || null;
    },
    text,
    partial,
    selector,
  );
  const el = handle.asElement();
  if (!el) throw new Error(`no element with text "${text}"`);
  await el.click();
  return el;
}

/** Sign in to the API as a customer-less admin and return the bearer token (used for setup/teardown via API). */
export async function apiLogin() {
  const r = await fetch(`${API}/admin/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(ADMIN),
  });
  const j = await r.json().catch(() => ({}));
  return j?.data?.token ?? j?.token ?? null;
}

export async function api(method, urlPath, { token, body, idem, form } = {}) {
  const headers = { Accept: 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (idem) headers['Idempotency-Key'] = idem;
  let payload;
  if (form) payload = form;
  else if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    payload = JSON.stringify(body);
  }
  const r = await fetch(`${API}${urlPath}`, { method, headers, body: payload });
  let j = null;
  try {
    j = await r.json();
  } catch {
    /* empty */
  }
  return { status: r.status, json: j };
}

export function randomPhone() {
  const n = Math.floor(Math.random() * 1e8).toString().padStart(8, '0');
  return `017${n}`;
}

export function uid() {
  return `${Date.now().toString(36)}${Math.floor(Math.random() * 1296).toString(36)}`;
}

/** Debug helper: list visible buttons/links/inputs on the page (text, testid, id, name). */
export async function dump(page, label = '') {
  const info = await page.evaluate(() => {
    const vis = (el) => !!(el.offsetWidth || el.offsetHeight);
    const pick = (sel) => [...document.querySelectorAll(sel)].filter(vis).map((el) => ({
      tag: el.tagName, t: (el.innerText || el.value || el.placeholder || el.getAttribute('aria-label') || '').trim().slice(0, 40),
      id: el.id, name: el.name, type: el.type, tid: el.getAttribute('data-testid') || undefined, sort: el.getAttribute('data-sort-key') || undefined,
    }));
    return { buttons: pick('button'), inputs: pick('input,select,textarea') };
  });
  console.log(`DUMP ${label}`, JSON.stringify(info));
}

/** Labelled controls on the page: "label text -> tag#id[name]" (compact debug output). */
export async function labels(page, label = '') {
  const rows = await page.evaluate(() => {
    const out = [];
    for (const l of document.querySelectorAll('label')) {
      const t = (l.innerText || '').trim().replace(/\s+/g, ' ').slice(0, 45);
      const c = (l.control || (l.htmlFor && document.getElementById(l.htmlFor)) || l.querySelector('input,select,textarea') || l.nextElementSibling?.querySelector?.('input,select,textarea') || l.nextElementSibling?.matches?.('input,select,textarea') && l.nextElementSibling || l.parentElement?.querySelector('input,select,textarea') || null);
      if (!t) continue;
      out.push(`${t} -> ${c ? c.tagName.toLowerCase() + '#' + (c.id || '') + (c.type ? '[' + c.type + ']' : '') : 'none'}`);
    }
    const btns = [...document.querySelectorAll('button')].map((b) => (b.innerText || b.getAttribute('aria-label') || '').trim()).filter(Boolean);
    return { out, btns: [...new Set(btns)].slice(0, 80) };
  });
  console.log(`LABELS ${label}:\n  ${rows.out.join('\n  ')}\n  BUTTONS: ${rows.btns.join(' | ')}`);
}

/** Fill an input found by its label text (label text starts with `text`). */
export async function fillLabel(page, text, value) {
  const ok = await page.evaluate((t) => {
    const l = [...document.querySelectorAll('label')].find((x) => (x.innerText || '').trim().replace(/\s+/g, ' ').startsWith(t));
    if (!l) return false;
    const c = (l.control || (l.htmlFor && document.getElementById(l.htmlFor)) || l.querySelector('input,select,textarea') || l.nextElementSibling?.querySelector?.('input,select,textarea') || l.nextElementSibling?.matches?.('input,select,textarea') && l.nextElementSibling || l.parentElement?.querySelector('input,select,textarea') || null);
    if (!c) return false;
    c.scrollIntoView({ block: 'center' });
    return true;
  }, text);
  if (!ok) throw new Error(`no field labelled "${text}"`);
  const handle = await page.evaluateHandle((t) => {
    const l = [...document.querySelectorAll('label')].find((x) => (x.innerText || '').trim().replace(/\s+/g, ' ').startsWith(t));
    return (l.control || (l.htmlFor && document.getElementById(l.htmlFor)) || l.querySelector('input,select,textarea') || l.nextElementSibling?.querySelector?.('input,select,textarea') || l.nextElementSibling?.matches?.('input,select,textarea') && l.nextElementSibling || l.parentElement?.querySelector('input,select,textarea') || null);
  }, text);
  const el = handle.asElement();
  const tag = await el.evaluate((e) => e.tagName);
  if (tag === 'SELECT') await el.select(String(value));
  else {
    await el.click({ clickCount: 3 });
    await page.keyboard.press('Backspace');
    await el.type(String(value));
  }
}
