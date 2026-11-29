import test from "node:test";
import assert from "node:assert/strict";

import { ApiError } from "../src/lib/api/client.ts";
import { ratingBars, reviewSummaryFrom, eligibleForProduct, eligibleByOrderItem, reviewFormToPayload, replyText, classifyReviewError, reviewFailureText } from "../src/lib/api/reviews.ts";
import { addressFormToPayload, emptyAddressForm, savedToForm, pickCheckoutAddress, isAlreadySaved, sortAddresses, classifyAddressError, otherSessionCount, deviceLabel, addressArea } from "../src/lib/api/addresses.ts";
import { contactFormToPayload, emptyContactForm, classifySupportError, supportFailureText, isClosed } from "../src/lib/api/support.ts";
import { moderationActionsFor, replyPayload, messageKind, openTicketCount } from "../src/lib/api/admin-engagement.ts";
import { uploadProblem } from "../src/lib/api/uploads.ts";

const item = (order_item_id, slug, id = 1) => ({ order_item_id, order_number: "ORD-1", product: { id, slug, name_en: slug, name_bn: slug }, variant_label_en: null, variant_label_bn: null, image_url: null, ordered_at: "2026-11-29" });

test("ratingBars lists 5 to 1 with whole-percent shares of all approved reviews", () => {
  const bars = ratingBars({ 5: 1, 4: 0, 3: 0, 2: 1, 1: 0 });
  assert.deepEqual(bars.map((b) => b.stars), [5, 4, 3, 2, 1]);
  assert.deepEqual(bars.map((b) => b.percent), [50, 0, 0, 50, 0]);
  assert.deepEqual(bars.map((b) => b.count), [1, 0, 0, 1, 0]);
  const thirds = ratingBars({ 5: 1, 4: 1, 3: 1, 2: 0, 1: 0 });
  assert.equal(thirds[0].percent, 33);
});

test("ratingBars is all zero without reviews and tolerates missing or bad input", () => {
  assert.ok(ratingBars({ 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 }).every((b) => b.percent === 0 && b.count === 0));
  assert.ok(ratingBars(undefined).every((b) => b.percent === 0));
  assert.equal(ratingBars({ 5: "x", 4: -3 })[0].count, 0);
});

test("reviewSummaryFrom fills a complete summary from partial meta", () => {
  const s = reviewSummaryFrom({ average: 3.5, rating_count: 2, breakdown: { 5: 1, 2: 1 } });
  assert.equal(s.average, 3.5);
  assert.deepEqual(s.breakdown, { 1: 0, 2: 1, 3: 0, 4: 0, 5: 1 });
  assert.equal(reviewSummaryFrom(null).rating_count, 0);
});

test("eligibility mapping: by product slug or id, and by order line", () => {
  const list = [item(11, "phone", 5), item(12, "case", 6), item(13, "phone", 5)];
  assert.deepEqual(eligibleForProduct(list, { slug: "phone" }).map((i) => i.order_item_id), [11, 13]);
  assert.deepEqual(eligibleForProduct(list, { id: 6 }).map((i) => i.order_item_id), [12]);
  assert.deepEqual(eligibleForProduct(list, { slug: "nothing" }), []);
  assert.deepEqual(eligibleForProduct(list, {}), []);
  assert.equal(eligibleByOrderItem(list, 12)?.product.slug, "case");
  assert.equal(eligibleByOrderItem(list, 99), undefined);
});

test("review form: stars and text are required, photos are sent only when touched", () => {
  const bad = reviewFormToPayload({ rating: 0, title: "", body: "ab", images: [] });
  assert.equal(bad.ok, false);
  assert.ok(bad.errors.rating && bad.errors.body);

  const ok = reviewFormToPayload({ rating: 4, title: "  Great  ", body: " Works well. ", images: [{ id: "U1", url: "u" }] });
  assert.equal(ok.ok, true);
  assert.deepEqual(ok.payload, { rating: 4, body: "Works well.", title: "Great", image_ids: ["U1"] });

  const untouched = reviewFormToPayload({ rating: 5, title: "", body: "Fine", images: [] }, "en", false);
  assert.deepEqual(untouched.payload, { rating: 5, body: "Fine" });
  const cleared = reviewFormToPayload({ rating: 5, title: "", body: "Fine", images: [] }, "en", true);
  assert.deepEqual(cleared.payload.image_ids, []);

  const many = reviewFormToPayload({ rating: 5, title: "", body: "Fine", images: Array.from({ length: 6 }, (_, i) => ({ id: String(i), url: "" })) });
  assert.ok(many.errors.images);
});

test("review errors are classified by code and explained", () => {
  assert.equal(classifyReviewError(new ApiError("REVIEW_NOT_ELIGIBLE", "x", 422)), "not_eligible");
  assert.equal(classifyReviewError(new ApiError("REVIEW_ALREADY_EXISTS", "x", 409)), "already_exists");
  assert.equal(classifyReviewError(new ApiError("VALIDATION_FAILED", "x", 422)), "validation");
  assert.equal(classifyReviewError(new Error("boom")), "other");
  assert.match(reviewFailureText("not_eligible", "en"), /delivered/);
  assert.match(reviewFailureText("already_exists", "bn"), /রিভিউ/);
  assert.equal(reviewFailureText("other", "en"), null);
});

test("seller reply picks the reader's language and falls back", () => {
  const reply = { body_en: "Thanks", body_bn: "ধন্যবাদ", replied_at: null };
  assert.equal(replyText(reply, "bn"), "ধন্যবাদ");
  assert.equal(replyText({ ...reply, body_bn: null }, "bn"), "Thanks");
  assert.equal(replyText(null, "en"), null);
  assert.equal(replyText({ body_en: "  ", body_bn: null, replied_at: null }, "en"), null);
});

const filled = () => ({ ...emptyAddressForm({ name: "Rahim Uddin", phone: "01712345678" }), divisionId: 3, districtId: 18, upazilaId: 301, addressLine: "House 12, Road 7", landmark: "  " });

test("address form maps to the API payload (blank landmark is null)", () => {
  const r = addressFormToPayload(filled());
  assert.equal(r.ok, true);
  assert.deepEqual(r.payload, { label: "home", recipient_name: "Rahim Uddin", phone: "01712345678", division_id: 3, district_id: 18, upazila_id: 301, address_line: "House 12, Road 7", landmark: null, is_default: false });
});

test("address form reports the missing pieces", () => {
  const r = addressFormToPayload({ ...emptyAddressForm(), phone: "123", addressLine: "x" });
  assert.equal(r.ok, false);
  assert.deepEqual(Object.keys(r.errors).sort(), ["address_line", "phone", "recipient_name", "upazila_id"]);
  assert.equal(addressFormToPayload({ ...filled(), phone: "+8801712345678" }).ok, true);
});

const saved = (over = {}) => ({
  id: "A1", label: "home", recipient_name: "Rahim", phone: "01712345678",
  division: { id: 3, name_en: "Dhaka", name_bn: "ঢাকা" }, district: { id: 18, name_en: "Dhaka", name_bn: "ঢাকা" }, upazila: { id: 301, name_en: "Dhanmondi", name_bn: "ধানমন্ডি" },
  address_line: "House 12, Road 7", landmark: null, is_default: false, serviceable: true, delivery_zone: { code: "inside_dhaka", name_en: "x", name_bn: "x" }, created_at: "", ...over,
});

test("a saved address round-trips into the form and the checkout preselect prefers a serviceable default", () => {
  const f = savedToForm(saved({ landmark: "Near the mosque", is_default: true }));
  assert.deepEqual([f.divisionId, f.districtId, f.upazilaId, f.landmark, f.isDefault], [3, 18, 301, "Near the mosque", true]);

  const list = [saved({ id: "A" }), saved({ id: "B", is_default: true, serviceable: false }), saved({ id: "C" })];
  assert.equal(pickCheckoutAddress(list)?.id, "A");
  assert.equal(pickCheckoutAddress([saved({ id: "B", is_default: true }), saved({ id: "A" })])?.id, "B");
  assert.equal(pickCheckoutAddress([saved({ serviceable: false })]), null);
  assert.equal(pickCheckoutAddress([]), null);
  assert.deepEqual(sortAddresses(list).map((a) => a.id), ["B", "A", "C"]);
});

test("isAlreadySaved ignores case, spacing and phone prefix; addressArea skips switched-off names", () => {
  const list = [saved()];
  assert.equal(isAlreadySaved(list, { upazilaId: 301, addressLine: "  house 12,  ROAD 7 ", phone: "+8801712345678" }), true);
  assert.equal(isAlreadySaved(list, { upazilaId: 302, addressLine: "House 12, Road 7", phone: "01712345678" }), false);
  assert.equal(addressArea(saved(), "en"), "Dhanmondi, Dhaka, Dhaka");
  assert.equal(addressArea(saved({ upazila: { id: 301, name_en: null, name_bn: null } }), "en"), "Dhaka, Dhaka");
  assert.equal(classifyAddressError(new ApiError("ADDRESS_LIMIT_REACHED", "x", 422)), "limit_reached");
});

test("sessions: other devices are counted and unnamed ones get a label", () => {
  assert.equal(otherSessionCount([{ current: true }, { current: false }, { current: false }]), 2);
  assert.equal(otherSessionCount([{ current: true }]), 0);
  assert.equal(deviceLabel({ device: null }, "en"), "Unknown device");
  assert.equal(deviceLabel({ device: "Pixel 8" }, "en"), "Pixel 8");
});

test("contact form: a guest needs name and phone, a signed-in customer does not send them", () => {
  const base = { ...emptyContactForm(), category: "delivery", subject: "Where is my parcel?", message: "It is late." };
  const guest = contactFormToPayload({ ...base, name: "Rahim", phone: "01712345678" }, { signedIn: false, orderPublicId: "O1" });
  assert.deepEqual(guest.payload, { subject: "Where is my parcel?", category: "delivery", message: "It is late.", name: "Rahim", phone: "01712345678", order_public_id: "O1" });

  const missing = contactFormToPayload(base, { signedIn: false });
  assert.deepEqual(Object.keys(missing.errors).sort(), ["name", "phone"]);

  const member = contactFormToPayload(base, { signedIn: true, attachmentIds: ["a", "b", "c", "d"] });
  assert.equal(member.payload.name, undefined);
  assert.deepEqual(member.payload.attachments, ["a", "b", "c"]);

  const guestAttach = contactFormToPayload({ ...base, name: "R", phone: "01712345678" }, { signedIn: false, attachmentIds: ["a"] });
  assert.equal(guestAttach.payload.attachments, undefined);

  const bad = contactFormToPayload({ ...base, category: "", subject: "ab", message: "no" }, { signedIn: true });
  assert.deepEqual(Object.keys(bad.errors).sort(), ["category", "message", "subject"]);
});

test("support errors: closed ticket, throttle and not found get friendly text", () => {
  assert.equal(classifySupportError(new ApiError("TICKET_CLOSED", "x", 422)), "ticket_closed");
  assert.equal(classifySupportError(new ApiError("RATE_LIMITED", "x", 429)), "rate_limited");
  assert.equal(classifySupportError(new ApiError("SERVER_ERROR", "x", 429)), "rate_limited");
  assert.equal(classifySupportError(new ApiError("NOT_FOUND", "x", 404)), "not_found");
  assert.match(supportFailureText("ticket_closed", "en"), /closed/);
  assert.match(supportFailureText("rate_limited", "en"), /minute/);
  assert.equal(supportFailureText("other", "en"), null);
  assert.equal(isClosed({ status: "closed" }), true);
  assert.equal(isClosed({ status: "resolved" }), false);
});

test("admin reviews: actions offered exclude the current state; reply needs one language", () => {
  assert.deepEqual(moderationActionsFor("pending"), ["approve", "reject", "hide"]);
  assert.deepEqual(moderationActionsFor("approved"), ["reject", "hide"]);
  assert.deepEqual(moderationActionsFor("rejected"), ["approve", "hide"]);
  assert.deepEqual(moderationActionsFor("hidden"), ["approve", "reject"]);
  assert.equal(replyPayload({ reply_en: " ", reply_bn: "" }), null);
  assert.deepEqual(replyPayload({ reply_en: " Thanks ", reply_bn: "" }), { reply_en: "Thanks" });
  assert.deepEqual(replyPayload({ reply_en: "a", reply_bn: "খ" }), { reply_en: "a", reply_bn: "খ" });
});

test("admin support: message looks and the open count", () => {
  assert.equal(messageKind({ author_type: "customer", is_internal: false }), "customer");
  assert.equal(messageKind({ author_type: "staff", is_internal: false }), "staff");
  assert.equal(messageKind({ author_type: "staff", is_internal: true }), "internal");
  assert.equal(openTicketCount({ open: 4, closed: 9 }), 4);
  assert.equal(openTicketCount({}), 0);
});

test("uploads: only JPEG, PNG and WebP up to 5 MB", () => {
  assert.equal(uploadProblem({ type: "image/png", size: 1000 }), null);
  assert.equal(uploadProblem({ type: "image/gif", size: 1000 }), "type");
  assert.equal(uploadProblem({ type: "image/jpeg", size: 6 * 1024 * 1024 }), "size");
});
