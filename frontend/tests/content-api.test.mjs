import test from "node:test";
import assert from "node:assert/strict";

import {
  bannerFormToPayload,
  bannerToForm,
  emptyBannerForm,
  emptyPageForm,
  emptySectionForm,
  isExternalLink,
  isValidBannerLink,
  moveItem,
  normalizeHomeFeed,
  pageFormToPayload,
  pickLanguage,
  safeBannerLink,
  sectionFormToPayload,
  sectionToForm,
} from "../src/lib/api/cms.ts";

test("home feed: the three banner placements always exist", () => {
  const feed = normalizeHomeFeed({ banners: { hero: [{ id: 1 }] } });
  assert.equal(feed.banners.hero.length, 1);
  assert.deepEqual(feed.banners.promo, []);
  assert.deepEqual(feed.banners.strip, []);
  assert.deepEqual(feed.sections, []);
  assert.deepEqual(normalizeHomeFeed(null).banners, { hero: [], promo: [], strip: [] });
});

test("banner links: site paths and https only, anything else falls back to the catalogue", () => {
  assert.equal(safeBannerLink("/products?category=phones"), "/products?category=phones");
  assert.equal(safeBannerLink("https://example.com/x"), "https://example.com/x");
  for (const bad of ["javascript:alert(1)", "//evil.example", "http://example.com", "", null, undefined]) {
    assert.equal(safeBannerLink(bad), "/products", String(bad));
  }
  assert.equal(isExternalLink("https://example.com"), true);
  assert.equal(isExternalLink("/offers"), false);
  assert.equal(isValidBannerLink("/offers"), true);
  assert.equal(isValidBannerLink("//host"), false);
  assert.equal(isValidBannerLink("http://x.test"), false);
});

test("language pick falls back to the other language when one is empty", () => {
  assert.equal(pickLanguage("Hello", "হ্যালো", "bn"), "হ্যালো");
  assert.equal(pickLanguage("Hello", "", "bn"), "Hello");
  assert.equal(pickLanguage("", "হ্যালো", "en"), "হ্যালো");
  assert.equal(pickLanguage(null, null, "en"), "");
});

test("banner form: required fields, link check, schedule order and the payload", () => {
  const empty = bannerFormToPayload(emptyBannerForm());
  assert.equal(empty.ok, false);
  assert.ok(empty.errors.title_en && empty.errors.title_bn && empty.errors.image_desktop_path);

  const base = { ...emptyBannerForm(), titleEn: "Eid", titleBn: "ঈদ", imageDesktopPath: "banner/2026/11/a.jpg", imageDesktopUrl: "http://x/a.jpg" };
  assert.equal(bannerFormToPayload({ ...base, linkUrl: "javascript:x" }).errors.link_url !== undefined, true);
  assert.equal(bannerFormToPayload({ ...base, startsAt: "2026-12-02T10:00", endsAt: "2026-12-01T10:00" }).errors.ends_at !== undefined, true);
  assert.equal(bannerFormToPayload({ ...base, sortOrder: "x" }).errors.sort_order !== undefined, true);

  const ok = bannerFormToPayload({ ...base, linkUrl: " /products ", subtitleEn: " Up to 40% ", startsAt: "2026-12-01T10:00", endsAt: "2026-12-02T10:00", sortOrder: "3" });
  assert.equal(ok.ok, true);
  assert.equal(ok.payload.link_url, "/products");
  assert.equal(ok.payload.subtitle_en, "Up to 40%");
  assert.equal(ok.payload.subtitle_bn, null);
  assert.equal(ok.payload.image_mobile_path, null);
  assert.equal(ok.payload.sort_order, 3);
  assert.equal(typeof ok.payload.starts_at, "string");
  assert.ok(new Date(ok.payload.ends_at) > new Date(ok.payload.starts_at));
});

test("banner form round-trips an API banner", () => {
  const form = bannerToForm({
    id: 1, placement: "promo", title_en: "A", title_bn: "বি", subtitle_en: null, subtitle_bn: null, cta_label_en: "Go", cta_label_bn: null,
    image_desktop_path: "banner/a.jpg", image_desktop_url: "http://x/a.jpg", image_mobile_path: null, image_mobile_url: null,
    link_url: "/offers", sort_order: 2, starts_at: null, ends_at: null, is_active: false, state: "inactive",
  });
  assert.equal(form.placement, "promo");
  assert.equal(form.sortOrder, "2");
  assert.equal(form.isActive, false);
  const payload = bannerFormToPayload(form).payload;
  assert.equal(payload.placement, "promo");
  assert.equal(payload.starts_at, null);
  assert.equal(payload.is_active, false);
});

test("section form: the config holds only what the type uses", () => {
  const base = { ...emptySectionForm(), titleEn: "T", titleBn: "টি" };
  assert.deepEqual(sectionFormToPayload({ ...base, type: "featured", limit: "6", categoryId: "9", productIds: [1] }).payload.config, { limit: 6 });
  assert.deepEqual(sectionFormToPayload({ ...base, type: "new_arrivals" }).payload.config, {});
  assert.deepEqual(sectionFormToPayload({ ...base, type: "category_products", categoryId: "4", limit: "" }).payload.config, { category_id: 4 });
  assert.deepEqual(sectionFormToPayload({ ...base, type: "manual_products", productIds: [3, 1, 2] }).payload.config, { product_ids: [3, 1, 2] });
  assert.deepEqual(sectionFormToPayload({ ...base, type: "category_grid", categoryIds: [5, 2] }).payload.config, { category_ids: [5, 2] });
});

test("section form: missing picks and bad limits are refused with the API's field names", () => {
  const base = { ...emptySectionForm(), titleEn: "T", titleBn: "টি" };
  assert.ok(sectionFormToPayload({ ...base, type: "category_products" }).errors["config.category_id"]);
  assert.ok(sectionFormToPayload({ ...base, type: "manual_products" }).errors["config.product_ids"]);
  assert.ok(sectionFormToPayload({ ...base, type: "manual_products", productIds: Array.from({ length: 25 }, (_, i) => i + 1) }).errors["config.product_ids"]);
  assert.ok(sectionFormToPayload({ ...base, type: "category_grid" }).errors["config.category_ids"]);
  assert.ok(sectionFormToPayload({ ...base, type: "featured", limit: "25" }).errors["config.limit"]);
  assert.ok(sectionFormToPayload({ ...base, type: "featured", limit: "0" }).errors["config.limit"]);
  assert.ok(sectionFormToPayload({ ...base, titleEn: "" }).errors.title_en);
});

test("section form loads an existing section back into the form", () => {
  const form = sectionToForm({ id: 1, type: "manual_products", title_en: "A", title_bn: "বি", config: { product_ids: [4, 2] }, sort_order: 5, starts_at: null, ends_at: null, is_active: true, state: "live" });
  assert.deepEqual(form.productIds, [4, 2]);
  assert.equal(form.sortOrder, "5");
});

test("page form: slug rules apply on create only, bodies are required in both languages", () => {
  const base = { ...emptyPageForm(), slug: "shipping-info", titleEn: "Shipping", titleBn: "শিপিং", bodyEn: "<p>x</p>", bodyBn: "<p>ক</p>" };
  assert.equal(pageFormToPayload({ ...base, slug: "bad slug!" }, false).errors.slug !== undefined, true);
  assert.equal(pageFormToPayload({ ...base, slug: "bad slug!" }, true).ok, true); // editing never sends the slug
  assert.equal("slug" in pageFormToPayload(base, true).payload, false);
  assert.equal(pageFormToPayload(base, false).payload.slug, "shipping-info");
  assert.equal(pageFormToPayload(base, false).payload.is_published, false);
  assert.ok(pageFormToPayload({ ...base, bodyBn: " " }, false).errors.body_bn);
  assert.equal(pageFormToPayload({ ...base, metaTitle: "  " }, false).payload.meta_title, null);
});

test("moveItem swaps neighbours and leaves the edges alone", () => {
  assert.deepEqual(moveItem([1, 2, 3], 1, -1), [2, 1, 3]);
  assert.deepEqual(moveItem([1, 2, 3], 1, 1), [1, 3, 2]);
  const same = [1, 2, 3];
  assert.equal(moveItem(same, 0, -1), same);
  assert.equal(moveItem(same, 2, 1), same);
});
