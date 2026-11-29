"use client";

/**
 * DateRangePicker: preset buttons (Today ... This year, Custom) plus from / to inputs for a report range.
 *   <DateRangePicker value={{ from, to }} onChange={setRange} />
 * - Dates are Asia/Dhaka calendar days; presets are computed in that zone, not the browser's (lib/report-range.ts).
 * - Controlled and URL-agnostic: keep the value in the query with `useUrlParams` (see app/admin/page.tsx and app/admin/reports/page.tsx).
 * - A range longer than 366 days, or ending before it starts, shows a message and is not passed on; the previous valid range stays.
 */

import React, { useEffect, useState } from "react";
import { CalendarRange } from "lucide-react";
import { filterInputClass } from "./ui";
import { tr, useAdminLanguage } from "./i18n";
import { MAX_RANGE_DAYS, PRESETS, matchPreset, presetRange, rangeProblemMessage, validateRange, type DateRange } from "@/lib/report-range";

export function DateRangePicker({ value, onChange }: { value: DateRange; onChange: (range: DateRange) => void }) {
  const language = useAdminLanguage();
  const [draft, setDraft] = useState<DateRange>(value);
  const [custom, setCustom] = useState(false);
  useEffect(() => setDraft(value), [value.from, value.to]); // eslint-disable-line react-hooks/exhaustive-deps

  const active = custom ? "custom" : matchPreset(value);
  const problem = validateRange(draft);

  const edit = (patch: Partial<DateRange>) => {
    const next = { ...draft, ...patch };
    setDraft(next);
    if (validateRange(next) === null) onChange(next);
  };

  return (
    <div className="space-y-2 print:hidden" data-testid="date-range">
      <div className="flex flex-wrap items-center gap-1.5">
        <CalendarRange className="w-4 h-4 text-slate-400 mr-1" aria-hidden="true" />
        {PRESETS.map((p) => {
          const selected = active === p.id;
          return (
            <button
              key={p.id}
              type="button"
              aria-pressed={selected}
              onClick={() => {
                const range = presetRange(p.id);
                if (range) {
                  setCustom(false);
                  onChange(range);
                } else setCustom(true);
              }}
              className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold border transition ${
                selected
                  ? "bg-emerald-600 border-emerald-600 text-white dark:bg-emerald-500 dark:border-emerald-500 dark:text-slate-950"
                  : "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-emerald-400"
              }`}
            >
              {tr({ en: p.en, bn: p.bn }, language)}
            </button>
          );
        })}
      </div>
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <label className="flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
          <span>{language === "bn" ? "শুরু" : "From"}</span>
          <input type="date" value={draft.from} max={draft.to || undefined} onChange={(e) => edit({ from: e.target.value })} className={`${filterInputClass} w-auto`} aria-label={language === "bn" ? "শুরুর তারিখ" : "From date"} />
        </label>
        <label className="flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
          <span>{language === "bn" ? "শেষ" : "To"}</span>
          <input type="date" value={draft.to} min={draft.from || undefined} onChange={(e) => edit({ to: e.target.value })} className={`${filterInputClass} w-auto`} aria-label={language === "bn" ? "শেষ তারিখ" : "To date"} />
        </label>
        <span className="text-[10px] text-slate-400">{language === "bn" ? `ঢাকার সময়, সর্বোচ্চ ${MAX_RANGE_DAYS} দিন` : `Dhaka days, up to ${MAX_RANGE_DAYS} days`}</span>
      </div>
      {problem && (
        <p role="alert" className="text-[11px] font-bold text-rose-600 dark:text-rose-400">
          {rangeProblemMessage(problem, language)}
        </p>
      )}
    </div>
  );
}
