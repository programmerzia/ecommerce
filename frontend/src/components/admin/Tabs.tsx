"use client";

/**
 * Tabs: a controlled, accessible tab strip (role=tablist, arrow keys). It renders only the strip; the page switches its own content on `value`.
 *   <Tabs tabs={[{ id: "all", label: { en: "All", bn: "সব" }, count: 12 }]} value={tab} onChange={setTab} />
 * `count` is optional (a number or undefined while unknown). `panelId` links the strip to the content's id for screen readers.
 */

import React from "react";
import { tr, useAdminLanguage, type Bi } from "./i18n";

export interface TabItem {
  id: string;
  label: Bi;
  count?: number;
  disabled?: boolean;
}

export function Tabs({ tabs, value, onChange, panelId, label }: { tabs: TabItem[]; value: string; onChange: (id: string) => void; panelId?: string; label?: Bi }) {
  const language = useAdminLanguage();
  const enabled = tabs.filter((t) => !t.disabled);

  const onKey = (e: React.KeyboardEvent) => {
    const i = enabled.findIndex((t) => t.id === value);
    if (i < 0) return;
    let next = -1;
    if (e.key === "ArrowRight") next = (i + 1) % enabled.length;
    else if (e.key === "ArrowLeft") next = (i - 1 + enabled.length) % enabled.length;
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = enabled.length - 1;
    if (next >= 0) {
      e.preventDefault();
      onChange(enabled[next].id);
      requestAnimationFrame(() => document.getElementById(`tab-${enabled[next].id}`)?.focus());
    }
  };

  return (
    <div role="tablist" aria-label={label ? tr(label, language) : undefined} onKeyDown={onKey} className="flex items-center gap-1 overflow-x-auto border-b border-slate-200 dark:border-slate-800">
      {tabs.map((tab) => {
        const active = tab.id === value;
        return (
          <button
            key={tab.id}
            id={`tab-${tab.id}`}
            type="button"
            role="tab"
            aria-selected={active}
            aria-controls={panelId}
            tabIndex={active ? 0 : -1}
            disabled={tab.disabled}
            onClick={() => onChange(tab.id)}
            className={`px-4 py-2.5 text-xs font-bold whitespace-nowrap border-b-2 -mb-px transition disabled:opacity-40 ${
              active ? "border-emerald-500 text-emerald-700 dark:text-emerald-400" : "border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
            }`}
          >
            {tr(tab.label, language)}
            {tab.count !== undefined && <span className="ml-1.5 text-[10px] font-mono px-1.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800">{tab.count}</span>}
          </button>
        );
      })}
    </div>
  );
}
