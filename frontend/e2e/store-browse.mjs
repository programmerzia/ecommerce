// Storefront browsing: home, catalog, search, product page, language switch, mobile viewport.
// Run: node e2e/store-browse.mjs
import {
  BASE, launch, instrument, step, finish, waitForText, netIdle, clickByText, setInput, Abort,
} from "./lib/store-helpers.mjs";

const ctx = { name: "browse" };
const { browser, page } = await launch({ width: 1366, height: 900 });
instrument(page, ctx);

const count = (sel) => page.$$eval(sel, (els) => els.length);
const bodyText = () => page.evaluate(() => document.body.innerText);
const noOverflow = () =>
  page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1);

try {
  await step(ctx, page, "home renders sections, banners and products from the API", async () => {
    await page.goto(`${BASE}/`, { waitUntil: process.env.E2E_WAIT || "domcontentloaded" });
    await page.waitForSelector('[data-testid="home-section"], a[href^="/products/"]');
    const sections = await count('[data-testid="home-section"]');
    const products = await count('a[href^="/products/"]');
    const hero = await count('[data-testid="promo-banners"], [data-testid="strip-banners"]');
    await new Promise((r) => setTimeout(r, 3000));
    const errorBlocks = await page.evaluate(() => (document.body.innerText.match(/Something went wrong/g) ?? []).length);
    console.log(`  home error blocks ("Something went wrong"): ${errorBlocks}`);
    if (errorBlocks > 0) throw new Error(`${errorBlocks} home section(s) show "Something went wrong"`);
    if (products < 1) throw new Error("no product links on home");
    if (sections < 1 && hero < 1) throw new Error("no home sections or banners rendered");
    console.log(`  home: sections=${sections} productLinks=${products} bannerBlocks=${hero}`);
  });

  await step(ctx, page, "category and product listing render with pagination", async () => {
    await page.goto(`${BASE}/products`, { waitUntil: process.env.E2E_WAIT || "domcontentloaded" });
    await page.waitForSelector('a[href^="/products/"]');
    const n = await count('a[href^="/products/"]');
    if (n < 2) throw new Error(`only ${n} product links on /products`);
    await page.goto(`${BASE}/products?per_page=5&page=2`, { waitUntil: process.env.E2E_WAIT || "domcontentloaded" });
    await page.waitForSelector('a[href^="/products/"]');
    const page2 = page.url();
    if (!/page=2/.test(page2)) throw new Error(`page=2 not kept in URL: ${page2}`);
    console.log(`  per_page=5 page 2 links: ${await count('a[href^="/products/"]')}`);
    const hasPrev = await page.$('nav[aria-label="Pagination"]');
    if (!hasPrev) throw new Error("pagination nav missing on page 2");
  });

  await step(ctx, page, "category filter narrows the listing", async () => {
    await page.goto(`${BASE}/products`, { waitUntil: process.env.E2E_WAIT || "domcontentloaded" });
    await page.waitForSelector('a[href^="/products/"]');
    const all = await count('a[href^="/products/"]');
    await clickByText(page, "button", "Smartphones");
    await page.waitForFunction(() => /category=/.test(location.search), { timeout: 20000 });
    await netIdle(page);
    const filtered = await count('a[href^="/products/"]');
    console.log(`  listing all=${all} smartphones=${filtered}`);
    if (filtered < 1) throw new Error("category filter returned no products");
  });

  await step(ctx, page, "sort changes the order via the URL", async () => {
    await page.goto(`${BASE}/products`, { waitUntil: process.env.E2E_WAIT || "domcontentloaded" });
    await page.waitForSelector('select[aria-label="Sort"]');
    await page.select('select[aria-label="Sort"]', "price_asc").catch(async () => {
      const opts = await page.$$eval('select[aria-label="Sort"] option', (os) => os.map((o) => o.value));
      await page.select('select[aria-label="Sort"]', opts.find((v) => /price/.test(v)) ?? opts[1]);
    });
    await page.waitForFunction(() => /sort=/.test(location.search), { timeout: 20000 });
    await netIdle(page);
    console.log(`  sorted url: ${page.url()}`);
  });

  await step(ctx, page, "search from the navbar finds products", async () => {
    await page.goto(`${BASE}/`, { waitUntil: process.env.E2E_WAIT || "domcontentloaded" });
    const input = await page.waitForSelector('input[placeholder]:not([type=tel]):not([type=email])', { visible: true });
    await input.click();
    await page.keyboard.type("briefcase", { delay: 30 });
    await page.waitForFunction(() => /briefcase/i.test(document.body.innerText), { timeout: 20000 });
    const btn = await page.waitForSelector('form button[aria-label="Search"]', { visible: true });
    await btn.click();
    await page.waitForFunction(() => /q=briefcase/.test(location.search), { timeout: 20000 });
    await netIdle(page);
    await waitForText(page, /briefcase/i);
    await page.waitForSelector('a[href^="/products/"]', { timeout: 20000 });
  });

  await step(ctx, page, "search with no hits shows an empty state", async () => {
    await page.goto(`${BASE}/products?q=zzqxnothingmatches`, { waitUntil: process.env.E2E_WAIT || "domcontentloaded" });
    await netIdle(page);
    const n = await count('a[href^="/products/"]');
    if (n !== 0) throw new Error(`expected no results, got ${n}`);
  });

  await step(ctx, page, "product page: images, variants, price, stock, reviews, return window", async () => {
    await page.goto(`${BASE}/products/${process.env.E2E_PRODUCT_SLUG || "bengal-craft-executive-leather-laptop-briefcase"}`, { waitUntil: process.env.E2E_WAIT || "domcontentloaded" });
    await page.waitForSelector("h1");
    const text = await bodyText();
    if (!/৳\s?[\d,]+/.test(text)) throw new Error("no ৳ price on product page");
    if (/\bTk\b|\$\s?\d/.test(text.slice(0, 4000)) && !/৳/.test(text)) throw new Error("price not formatted as ৳");
    if (!/In stock|Out of stock/i.test(text)) throw new Error("no stock state text");
    const imgs = await count("img[src*='/'], img[src]");
    const reviewsTab = /Reviews|রিভিউ/i.test(text);
    const returnText = /return|রিটার্ন/i.test(text);
    console.log(`  product: imgs~${imgs} reviewsText=${reviewsTab} returnText=${returnText}`);
    if (!returnText) throw new Error("return window text not shown");
    const priceSample = (text.match(/৳\s?[\d,]+/g) ?? []).slice(0, 4).join(" | ");
    console.log(`  prices shown: ${priceSample}`);
    await page.evaluate(() => {
      const btn = [...document.querySelectorAll("button")].find((b) => /Reviews|রিভিউ/i.test(b.innerText));
      btn?.click();
    });
    await netIdle(page);
  });

  await step(ctx, page, "variant picker switches the selected variant", async () => {
    await page.goto(`${BASE}/products/${process.env.E2E_PRODUCT_SLUG || "bengal-craft-executive-leather-laptop-briefcase"}`, { waitUntil: process.env.E2E_WAIT || "domcontentloaded" });
    await page.waitForSelector("h1");
    const before = await bodyText();
    const clicked = await page.evaluate(() => {
      const b = [...document.querySelectorAll("button")].find((x) => /Black|কালো|BLK|Brown|বাদামী/i.test(x.innerText));
      if (!b) return false;
      b.click();
      return true;
    });
    if (!clicked) throw new Error("no variant option button found (Black/Brown)");
    await netIdle(page);
    const after = await bodyText();
    if (before === after) throw new Error("page text unchanged after selecting another variant");
  });

  await step(ctx, page, "language switch EN and BN", async () => {
    await page.goto(`${BASE}/`, { waitUntil: process.env.E2E_WAIT || "domcontentloaded" });
    await clickByText(page, "button", "বাংলা");
    await page.waitForFunction(() => /[ঀ-৿]/.test(document.body.innerText), { timeout: 20000 });
    await clickByText(page, "button", "English");
    await page.waitForFunction(() => /Login|Search|Products|Home/i.test(document.body.innerText), { timeout: 20000 });
  });

  await step(ctx, page, "mobile 390px: home, product, cart and checkout without horizontal scroll", async () => {
    await page.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });
    const paths = ["/", `/products/${process.env.E2E_PRODUCT_SLUG || "bengal-craft-executive-leather-laptop-briefcase"}`, "/cart", "/checkout"];
    const bad = [];
    for (const p of paths) {
      await page.goto(`${BASE}${p}`, { waitUntil: process.env.E2E_WAIT || "domcontentloaded" });
      await netIdle(page);
      if (!(await noOverflow())) bad.push(p);
      console.log(`  mobile ${p}: overflow-free=${!bad.includes(p)}`);
    }
    await page.setViewport({ width: 1366, height: 900 });
    if (bad.length) throw new Error(`horizontal scroll on ${bad.join(", ")}`);
  });
} catch (err) {
  if (!(err instanceof Abort)) console.log(`FAIL unexpected: ${err}`);
  ctx.failed = (ctx.failed ?? 0) + 1;
}

await finish(ctx, browser);
