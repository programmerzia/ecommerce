import test from "node:test";
import assert from "node:assert/strict";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

import {
  addDays,
  bucketLabel,
  chooseGroup,
  daysInclusive,
  dhakaToday,
  formatBp,
  matchPreset,
  presetRange,
  rangeFromParams,
  trendFromBp,
  validateRange,
} from "../src/lib/report-range.ts";
import { bpToPercentLabel, adminReports } from "../src/lib/api/admin-reports.ts";
import { formatDuration, formatCount } from "../src/components/admin/reports/format.ts";
import { RankBars } from "../src/components/admin/charts/RankBars.tsx";

const at = (iso) => new Date(iso);

test("Dhaka today is UTC plus six hours, around midnight UTC", () => {
  assert.equal(dhakaToday(at("2026-11-29T17:59:59Z")), "2026-11-29");
  assert.equal(dhakaToday(at("2026-11-29T18:00:00Z")), "2026-11-30"); // Dhaka midnight
  assert.equal(dhakaToday(at("2026-12-31T20:00:00Z")), "2027-01-01"); // year turns in Dhaka first
  assert.equal(dhakaToday(at("2026-11-30T00:00:00Z")), "2026-11-30");
});

test("presets are computed on the Dhaka day", () => {
  const now = at("2026-11-29T20:00:00Z"); // 30 Nov 02:00 in Dhaka
  assert.deepEqual(presetRange("today", now), { from: "2026-11-30", to: "2026-11-30" });
  assert.deepEqual(presetRange("yesterday", now), { from: "2026-11-29", to: "2026-11-29" });
  assert.deepEqual(presetRange("last7", now), { from: "2026-11-24", to: "2026-11-30" });
  assert.deepEqual(presetRange("last30", now), { from: "2026-11-01", to: "2026-11-30" });
  assert.deepEqual(presetRange("thisMonth", now), { from: "2026-11-01", to: "2026-11-30" });
  assert.deepEqual(presetRange("lastMonth", now), { from: "2026-10-01", to: "2026-10-31" });
  assert.deepEqual(presetRange("thisYear", now), { from: "2026-01-01", to: "2026-11-30" });
  assert.equal(presetRange("custom", now), null);
});

test("last month crosses a year and a leap February", () => {
  assert.deepEqual(presetRange("lastMonth", at("2027-01-10T06:00:00Z")), { from: "2026-12-01", to: "2026-12-31" });
  assert.deepEqual(presetRange("lastMonth", at("2028-03-05T06:00:00Z")), { from: "2028-02-01", to: "2028-02-29" });
});

test("matchPreset finds the preset a range equals, else custom", () => {
  const now = at("2026-11-29T06:00:00Z");
  assert.equal(matchPreset({ from: "2026-11-23", to: "2026-11-29" }, now), "last7");
  assert.equal(matchPreset({ from: "2026-11-29", to: "2026-11-29" }, now), "today");
  assert.equal(matchPreset({ from: "2026-11-02", to: "2026-11-09" }, now), "custom");
});

test("range validation: invalid, order, and the 366 day limit", () => {
  assert.equal(validateRange({ from: "2026-11-01", to: "2026-11-30" }), null);
  assert.equal(validateRange({ from: "2026-02-30", to: "2026-03-05" }), "invalid");
  assert.equal(validateRange({ from: "", to: "2026-03-05" }), "invalid");
  assert.equal(validateRange({ from: "2026-11-30", to: "2026-11-01" }), "order");
  assert.equal(validateRange({ from: "2026-01-01", to: "2026-12-31" }), null); // 365 days
  assert.equal(validateRange({ from: "2028-01-01", to: "2028-12-31" }), null); // 366 days (leap year)
  assert.equal(validateRange({ from: "2026-01-01", to: "2027-01-02" }), "too_long"); // 367
  assert.equal(daysInclusive("2026-11-01", "2026-11-01"), 1);
});

test("rangeFromParams falls back to the last 30 days on a bad or missing range", () => {
  const now = at("2026-11-29T06:00:00Z");
  assert.deepEqual(rangeFromParams("2026-11-01", "2026-11-10", now), { from: "2026-11-01", to: "2026-11-10" });
  assert.deepEqual(rangeFromParams(null, null, now), { from: "2026-10-31", to: "2026-11-29" });
  assert.deepEqual(rangeFromParams("2020-01-01", "2026-11-10", now), { from: "2026-10-31", to: "2026-11-29" });
});

test("addDays handles month ends", () => {
  assert.equal(addDays("2026-02-28", 1), "2026-03-01");
  assert.equal(addDays("2026-03-01", -1), "2026-02-28");
});

test("the grouping follows the range length", () => {
  assert.equal(chooseGroup({ from: "2026-11-29", to: "2026-11-29" }), "day");
  assert.equal(chooseGroup({ from: "2026-10-30", to: "2026-11-29" }), "day"); // 31 days
  assert.equal(chooseGroup({ from: "2026-10-29", to: "2026-11-29" }), "week"); // 32 days
  assert.equal(chooseGroup({ from: "2026-08-01", to: "2026-11-28" }), "week"); // 120 days
  assert.equal(chooseGroup({ from: "2026-08-01", to: "2026-11-29" }), "month"); // 121 days
  assert.equal(chooseGroup({ from: "2026-01-01", to: "2026-12-31" }), "month");
});

test("basis points format as percentages, with sign, nulls and Bangla numerals", () => {
  assert.equal(formatBp(null), "-");
  assert.equal(formatBp(undefined), "-");
  assert.equal(formatBp(0), "0%");
  assert.equal(formatBp(9090), "90.9%");
  assert.equal(formatBp(905), "9.05%");
  assert.equal(formatBp(10000), "100%");
  assert.equal(formatBp(-250), "-2.5%");
  assert.equal(formatBp(-5), "-0.05%");
  assert.equal(formatBp(1234, "en", { signed: true }), "+12.34%");
  assert.equal(formatBp(0, "en", { signed: true }), "0%");
  assert.equal(formatBp(9090, "bn"), "৯০.৯%");
  assert.equal(bpToPercentLabel(5000), "50%");
});

test("a trend comes from the change, and is absent without previous data", () => {
  assert.equal(trendFromBp(null), undefined);
  assert.deepEqual(trendFromBp(1250), { label: "+12.5%", direction: "up" });
  assert.deepEqual(trendFromBp(-300), { label: "-3%", direction: "down" });
  assert.deepEqual(trendFromBp(0), { label: "0%", direction: "flat" });
});

test("bucket labels", () => {
  assert.equal(bucketLabel("2026-11-09", "day", "en"), "9 Nov");
  assert.equal(bucketLabel("2026-11-01", "month", "en"), "Nov 2026");
  assert.equal(bucketLabel("2026-11-09", "week", "bn"), "৯ নভে");
});

test("durations and counts", () => {
  assert.equal(formatDuration(null), "-");
  assert.equal(formatDuration(45), "45 min");
  assert.equal(formatDuration(320), "5 h 20 min");
  assert.equal(formatDuration(120), "2 h");
  assert.equal(formatDuration(3180), "2 d 5 h");
  assert.equal(formatCount(1234567), "12,34,567");
  assert.equal(formatCount(null), "-");
});

test("reports API sends the range as from and to", async () => {
  const calls = [];
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (url) => {
    calls.push(String(url));
    return new Response(JSON.stringify({ success: true, data: { ok: true } }), { status: 200, headers: { "Content-Type": "application/json" } });
  };
  try {
    await adminReports.sales({ from: "2026-11-01", to: "2026-11-30" }, "week");
    await adminReports.products({ from: "2026-11-01", to: "2026-11-30" }, { sort: "units", categoryId: 4, limit: 5 });
  } finally {
    globalThis.fetch = realFetch;
  }
  assert.match(calls[0], /\/admin\/reports\/sales\?from=2026-11-01&to=2026-11-30&group=week$/);
  assert.match(calls[1], /\/admin\/reports\/products\?from=2026-11-01&to=2026-11-30&category_id=4&sort=units&limit=5$/);
});

test("RankBars lists rows in order with values, and says so when empty", () => {
  const html = renderToStaticMarkup(React.createElement(RankBars, { data: [{ label: "Panjabi", value: 200 }, { label: "Saree", value: 100 }] }));
  assert.ok(html.indexOf("Panjabi") < html.indexOf("Saree"));
  assert.match(html, /width:100%/);
  assert.match(html, /width:50%/);
  assert.match(renderToStaticMarkup(React.createElement(RankBars, { data: [] })), /No data yet/);
});
