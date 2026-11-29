"use client";

/**
 * FilterBar: search + select filters + date range + "clear" + chips for what is active.
 *
 * It is controlled by one flat map of strings, the same map `usePagedList` keeps as `filters`:
 *   <FilterBar values={filters} onChange={setFilters} search={{ placeholder: "Search..." }} selects={[...]} dateRange={{...}} />
 *
 * - `search`: `{ key = "q", placeholder }`. The input is debounced (300 ms) before `onChange` fires.
 * - `selects`: `{ key, label, options: [{ value, label }], allLabel? }`. The empty string means "all".
 * - `dateRange`: `{ fromKey, toKey, label? }`, plain YYYY-MM-DD strings (what the API's date_from / date_to take).
 * - `extra`: any node placed after the controls (an export button, a toggle).
 * Active filters show as removable chips; "Clear" resets everything to "".
 */

import React, { useEffect, useRef, useState } from "react";
import { Search, X } from "lucide-react";
import { filterInputClass } from "./ui";
import { tr, useAdminLanguage, type Bi } from "./i18n";

export interface FilterSelect {
  key: string;
  label: Bi;
  options: { value: string; label: Bi }[];
  allLabel?: Bi;
}

export interface FilterBarProps {
  values: Record<string, string>;
  onChange: (next: Record<string, string>) => void;
  search?: { key?: string; placeholder?: Bi };
  selects?: FilterSelect[];
  dateRange?: { fromKey: string; toKey: string; label?: Bi };
  extra?: React.ReactNode;
  debounceMs?: number;
}

/** The chips for what is active: pure, so it is tested without a DOM. */
export function activeFilterChips(props: Pick<FilterBarProps, "values" | "search" | "selects" | "dateRange">, language: "en" | "bn" = "en") {
  const { values, search, selects = [], dateRange } = props;
  const chips: { keys: string[]; label: string }[] = [];
  const searchKey = search ? (search.key ?? "q") : null;
  if (searchKey && values[searchKey]) chips.push({ keys: [searchKey], label: `"${values[searchKey]}"` });
  for (const s of selects) {
    const value = values[s.key];
    if (!value) continue;
    const option = s.options.find((o) => o.value === value);
    chips.push({ keys: [s.key], label: `${tr(s.label, language)}: ${option ? tr(option.label, language) : value}` });
  }
  if (dateRange && (values[dateRange.fromKey] || values[dateRange.toKey])) {
    chips.push({ keys: [dateRange.fromKey, dateRange.toKey], label: `${values[dateRange.fromKey] || "…"} → ${values[dateRange.toKey] || "…"}` });
  }
  return chips;
}

export function FilterBar(props: FilterBarProps) {
  const { values, onChange, search, selects = [], dateRange, extra, debounceMs = 300 } = props;
  const language = useAdminLanguage();
  const bn = language === "bn";
  const searchKey = search?.key ?? "q";

  // The box keeps its own text so typing is instant; the parent hears about it after the pause.
  const [text, setText] = useState(values[searchKey] ?? "");
  const valuesRef = useRef(values);
  valuesRef.current = values;
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  useEffect(() => {
    if (!search) return;
    if (text === (valuesRef.current[searchKey] ?? "")) return;
    const t = setTimeout(() => onChangeRef.current({ ...valuesRef.current, [searchKey]: text }), debounceMs);
    return () => clearTimeout(t);
  }, [text, search, searchKey, debounceMs]);

  // A clear (or a preset) from outside empties the box too.
  const external = values[searchKey] ?? "";
  useEffect(() => {
    setText((current) => (current !== external && external === "" ? "" : current));
  }, [external]);

  const set = (patch: Record<string, string>) => onChange({ ...values, ...patch });
  const chips = activeFilterChips({ values, search, selects, dateRange }, language);
  const clearAll = () => {
    setText("");
    const cleared: Record<string, string> = { ...values };
    for (const chip of chips) for (const k of chip.keys) cleared[k] = "";
    onChange(cleared);
  };

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-3 space-y-2.5 shadow-subtle transition-colors">
      <div className="flex flex-col lg:flex-row lg:items-center gap-2.5 flex-wrap">
        {search && (
          <div className="relative w-full lg:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
            <input
              type="search"
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={search.placeholder ? tr(search.placeholder, language) : bn ? "খুঁজুন..." : "Search..."}
              aria-label={bn ? "খুঁজুন" : "Search"}
              className={`${filterInputClass} w-full pl-9`}
            />
          </div>
        )}

        {selects.map((s) => (
          <select key={s.key} value={values[s.key] ?? ""} onChange={(e) => set({ [s.key]: e.target.value })} aria-label={tr(s.label, language)} className={filterInputClass}>
            <option value="">{s.allLabel ? tr(s.allLabel, language) : `${bn ? "সব" : "All"} ${tr(s.label, language)}`}</option>
            {s.options.map((o) => (
              <option key={o.value} value={o.value}>
                {tr(o.label, language)}
              </option>
            ))}
          </select>
        ))}

        {dateRange && (
          <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
            <span>{dateRange.label ? tr(dateRange.label, language) : bn ? "তারিখ" : "Date"}</span>
            <input
              type="date"
              value={values[dateRange.fromKey] ?? ""}
              max={values[dateRange.toKey] || undefined}
              onChange={(e) => set({ [dateRange.fromKey]: e.target.value })}
              aria-label={bn ? "শুরুর তারিখ" : "From date"}
              className={filterInputClass}
            />
            <span aria-hidden="true">→</span>
            <input
              type="date"
              value={values[dateRange.toKey] ?? ""}
              min={values[dateRange.fromKey] || undefined}
              onChange={(e) => set({ [dateRange.toKey]: e.target.value })}
              aria-label={bn ? "শেষ তারিখ" : "To date"}
              className={filterInputClass}
            />
          </div>
        )}

        {extra}

        {chips.length > 0 && (
          <button type="button" onClick={clearAll} className="lg:ml-auto text-xs font-bold text-slate-500 hover:text-slate-900 dark:hover:text-white">
            {bn ? "সব মুছুন" : "Clear"}
          </button>
        )}
      </div>

      {chips.length > 0 && (
        <ul className="flex flex-wrap gap-1.5" aria-label={bn ? "সক্রিয় ফিল্টার" : "Active filters"}>
          {chips.map((chip) => (
            <li key={chip.keys.join("|")} className="inline-flex items-center gap-1 pl-2.5 pr-1 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 text-[11px] font-bold text-emerald-800 dark:text-emerald-300">
              {chip.label}
              <button
                type="button"
                aria-label={`${bn ? "সরান" : "Remove"} ${chip.label}`}
                onClick={() => {
                  if (chip.keys.includes(searchKey)) setText("");
                  onChange({ ...values, ...Object.fromEntries(chip.keys.map((k) => [k, ""])) });
                }}
                className="p-0.5 rounded-full hover:bg-emerald-100 dark:hover:bg-emerald-900"
              >
                <X className="w-3 h-3" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
