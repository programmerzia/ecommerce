"use client";

import React from "react";
import { Printer } from "lucide-react";
import { ExportButton } from "@/components/admin/ExportButton";
import { smallButton } from "@/components/admin/ui";
import { tr, useAdminLanguage, type Bi } from "@/components/admin/i18n";
import { exportPath, type ExportType } from "@/lib/api";
import type { DateRange } from "@/lib/report-range";
import type { Language } from "@/types";

/** What every tab receives from the reports page. */
export interface TabProps {
  range: DateRange;
  /** The URL query (tab, from, to and the tab's own filters). */
  params: Record<string, string>;
  set: (patch: Record<string, string | undefined>) => void;
  /** False until the URL has been read; tabs fetch only when true. */
  enabled: boolean;
  canExport: boolean;
  lang: Language;
}

/** Controls row of a tab: its own filters on the left, CSV export and print on the right (both hidden when printing). */
export function TabToolbar({ children, exportType, query, range, canExport }: { children?: React.ReactNode; exportType?: ExportType; query?: Record<string, string | number | undefined>; range: DateRange; canExport: boolean }) {
  const language = useAdminLanguage();
  return (
    <div className="flex flex-wrap items-end justify-between gap-3 print:hidden">
      <div className="flex flex-wrap items-end gap-3">{children}</div>
      <div className="flex items-center gap-2">
        {exportType && (
          <ExportButton path={exportPath(exportType)} query={{ from: range.from, to: range.to, ...query }} filename={`${exportType}-${range.from}-to-${range.to}.csv`} visible={canExport} />
        )}
        <button type="button" onClick={() => window.print()} className={`${smallButton} inline-flex items-center gap-1.5 py-2`}>
          <Printer className="w-3.5 h-3.5" />
          {language === "bn" ? "প্রিন্ট" : "Print"}
        </button>
      </div>
    </div>
  );
}

export function SelectField({ label, value, onChange, options }: { label: Bi; value: string; onChange: (value: string) => void; options: { value: string; label: Bi }[] }) {
  const language = useAdminLanguage();
  return (
    <label className="text-[11px] font-bold text-slate-500 dark:text-slate-400 space-y-1">
      <span className="block">{tr(label, language)}</span>
      <select value={value} onChange={(e) => onChange(e.target.value)} className="block rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-800 dark:text-slate-200 px-2.5 py-2">
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {tr(o.label, language)}
          </option>
        ))}
      </select>
    </label>
  );
}

export const num = "font-mono";
