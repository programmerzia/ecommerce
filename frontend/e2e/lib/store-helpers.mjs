// Shared helpers for the storefront end-to-end scripts (prefix: store-).
import puppeteer from "puppeteer-core";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
export const E2E_DIR = path.resolve(here, "..");
export const ARTIFACTS = path.join(E2E_DIR, "artifacts");
export const STATE_FILE = path.join(ARTIFACTS, "store-state.json");
export const BASE = process.env.E2E_BASE_URL || "http://localhost:3000";
export const API = process.env.E2E_API_URL || "http://localhost:8010/api/v1";
export const ADMIN = { email: process.env.E2E_ADMIN_EMAIL || "admin@example.com", password: process.env.E2E_ADMIN_PASSWORD || "change-me-now" };
export const OTP = "123456";

fs.mkdirSync(ARTIFACTS, { recursive: true });

export function loadState() {
  try {
    return JSON.parse(fs.readFileSync(STATE_FILE, "utf8"));
  } catch {
    return {};
  }
}
export function saveState(patch) {
  const next = { ...loadState(), ...patch };
  fs.writeFileSync(STATE_FILE, JSON.stringify(next, null, 2));
  return next;
}

/** Random Bangladeshi mobile number (017/016/018 ...). */
export function randomPhone() {
  const prefix = ["017", "016", "018", "019"][Math.floor(Math.random() * 4)];
  let rest = "";
  for (let i = 0; i < 8; i++) rest += Math.floor(Math.random() * 10);
  return prefix + rest;
}

export async function launch({ width = 1366, height = 900 } = {}) {
  const browser = await puppeteer.launch({
    executablePath: "/usr/bin/google-chrome",
    headless: "new",
    args: ["--no-sandbox", "--disable-dev-shm-usage"],
    defaultViewport: null,
  });
  const page = await browser.newPage();
  await page.setViewport({ width, height });
  page.setDefaultTimeout(20000);
  return { browser, page };
}

/**
 * Records console errors, uncaught page errors, failed requests and HTTP >= 400
 * responses. Calls to `expectStatus` mark matching responses as expected.
 */
export function instrument(page, ctx) {
  ctx.findings = ctx.findings ?? [];
  ctx.expected = ctx.expected ?? [];
  const add = (kind, msg) => {
    ctx.findings.push({ kind, msg, step: ctx.current ?? "" });
    console.log(`  [${kind}] ${msg}`);
  };
  page.on("console", (m) => {
    if (m.type() === "error") add("console", m.text().slice(0, 300));
  });
  page.on("pageerror", (e) => add("pageerror", String(e.message ?? e).slice(0, 300)));
  page.on("requestfailed", (r) => {
    const url = r.url();
    if (url.includes("/_next/webpack-hmr") || url.includes("_rsc=")) return; // Next prefetch aborted on navigation
    add("requestfailed", `${r.method()} ${url} ${r.failure()?.errorText ?? ""}`);
  });
  page.on("response", async (res) => {
    const status = res.status();
    const url = res.url();
    if (status < 400 || url.includes("/_next/")) return;
    let code = "";
    let message = "";
    try {
      const body = JSON.parse(await res.text());
      code = body.code ?? "";
      message = body.message ?? "";
    } catch {
      /* not JSON */
    }
    const method = res.request().method();
    const line = `${method} ${url} -> ${status} code=${code || "-"} message=${message || "-"}`;
    const exp = ctx.expected.find((e) => e.status === status && (!e.match || url.includes(e.match)));
    if (exp) {
      console.log(`  [expected] ${line}`);
      return;
    }
    add(url.includes(":8010") ? "api" : "http", line);
  });
}

export function expectStatus(ctx, status, match) {
  ctx.expected.push({ status, match });
}

export async function shot(page, name) {
  const file = path.join(ARTIFACTS, `store-${name.replace(/[^a-z0-9-]+/gi, "-")}.png`);
  await page.screenshot({ path: file, fullPage: true }).catch(() => {});
  return file;
}

export class Abort extends Error {}

/** Runs one named step, prints PASS or FAIL, screenshots on failure. Throws Abort when `fatal`. */
export async function step(ctx, page, name, fn, { fatal = false } = {}) {
  ctx.current = name;
  try {
    const result = await fn();
    console.log(`PASS ${name}`);
    return result;
  } catch (err) {
    const msg = String(err?.message ?? err).split("\n")[0].slice(0, 400);
    const file = page ? await shot(page, `${ctx.name ?? "flow"}-${name}`) : "";
    console.log(`FAIL ${name}: ${msg}${file ? ` (screenshot ${file})` : ""}`);
    ctx.failed = (ctx.failed ?? 0) + 1;
    if (fatal) throw new Abort(name);
    return undefined;
  }
}

export function finish(ctx, browser) {
  const counts = {};
  for (const f of ctx.findings ?? []) counts[f.kind] = (counts[f.kind] ?? 0) + 1;
  console.log(`\nDIAG ${JSON.stringify(counts)}`);
  for (const f of ctx.findings ?? []) console.log(`DIAG ${f.kind} @${f.step}: ${f.msg}`);
  return browser.close().then(() => {
    process.exitCode = ctx.failed ? 1 : 0;
  });
}

export async function waitForText(page, pattern, timeout = 20000) {
  const re = pattern instanceof RegExp ? pattern.source : pattern;
  await page.waitForFunction(
    (src) => new RegExp(src, "i").test(document.body.innerText),
    { timeout },
    re,
  );
}

/** Click the first visible element matching `selector` whose text matches `text`. */
export async function clickByText(page, selector, text) {
  const handle = await page.evaluateHandle(
    (sel, t) => {
      const re = new RegExp(t, "i");
      return [...document.querySelectorAll(sel)].find((el) => re.test(el.innerText || el.textContent || "") && el.getClientRects().length > 0) ?? null;
    },
    selector,
    text,
  );
  const el = handle.asElement();
  if (!el) throw new Error(`no visible "${selector}" matching /${text}/`);
  await el.click();
  return el;
}

export async function setInput(page, selector, value) {
  await page.waitForSelector(selector, { visible: true });
  await page.click(selector);
  const existing = await page.$eval(selector, (el) => String(el.value ?? "").length);
  await page.keyboard.press("End");
  for (let i = 0; i < existing; i++) await page.keyboard.press("Backspace");
  await page.type(selector, value, { delay: 15 });
}

export async function selectOption(page, selector, value) {
  await page.waitForSelector(selector, { visible: true });
  await page.select(selector, value);
}

export async function netIdle(page) {
  await page.waitForNetworkIdle({ idleTime: 500, timeout: 20000 }).catch(() => {});
}

/** Customer sign-in through the phone OTP modal from the navbar. */
export async function signInCustomer(page, phone) {
  await page.goto(`${BASE}/`, { waitUntil: "networkidle2" });
  await clickByText(page, "button", "^\\s*(Login|লগইন)\\s*$");
  await page.waitForSelector('input[type="tel"]', { visible: true });
  await setInput(page, 'input[type="tel"]', phone);
  await clickByText(page, "button[type=submit]", "Send Verification OTP|ওটিপি পাঠান");
  await page.waitForFunction(() => document.querySelectorAll('input[inputmode="numeric"]').length === 6, { timeout: 20000 });
  // The OTP is six single-digit boxes: focus each one and type its digit.
  const boxes = await page.$$('input[inputmode="numeric"]');
  for (let i = 0; i < OTP.length && i < boxes.length; i++) {
    await boxes[i].focus();
    await page.keyboard.type(OTP[i]);
    await new Promise((r) => setTimeout(r, 120));
  }
  await clickByText(page, "button[type=submit]", "Verify & Sign In|যাচাই");
  await page.waitForFunction(() => !document.querySelector('input[inputmode="numeric"]'), { timeout: 20000 });
  await netIdle(page);
}

/** Pick an option in the <select> that sits next to a label (Division, District, Upazila...). Uses real events. */
export async function pickAreaSelect(page, labelRe, optionRe) {
  const tag = `sel-${Math.random().toString(36).slice(2, 8)}`;
  await page.waitForFunction(
    (lre, t) => {
      const label = [...document.querySelectorAll("label")].filter((l) => new RegExp(lre, "i").test(l.innerText)).pop();
      const sel = label?.parentElement?.querySelector("select");
      if (!sel) return false;
      sel.setAttribute("data-e2e", t);
      return sel.options.length > 0;
    },
    { timeout: 20000 },
    labelRe.source,
    tag,
  );
  const value = await page.$eval(`select[data-e2e="${tag}"]`, (sel, ore) => {
    const opt = [...sel.options].find((o) => new RegExp(ore, "i").test(o.text)) ?? sel.options[0];
    return opt.value;
  }, optionRe.source);
  const current = await page.$eval(`select[data-e2e="${tag}"]`, (sel) => sel.value);
  if (current !== value) {
    await page.select(`select[data-e2e="${tag}"]`, value);
    await netIdle(page);
  }
}
