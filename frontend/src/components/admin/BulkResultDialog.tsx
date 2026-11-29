"use client";

/**
 * BulkResultDialog: what happened to each item of a bulk action. The API answers 200 even when some items failed, so this is
 * where staff learn which ones and why. Build the summary with `summariseBulk` (lib/api/bulk.ts).
 */

import React from "react";
import { CheckCircle2, XCircle } from "lucide-react";
import { bulkHeadline, type BulkSummary } from "@/lib/api";
import { Modal, primaryButton } from "./ui";
import { tr, useAdminLanguage, type Bi } from "./i18n";

export function BulkResultDialog({ summary, title, onClose }: { summary: BulkSummary; title: Bi; onClose: () => void }) {
  const language = useAdminLanguage();
  const bn = language === "bn";
  return (
    <Modal title={tr(title, language)} subtitle={bulkHeadline(summary, language)} onClose={onClose}>
      <div className="space-y-3 text-xs" data-testid="bulk-result">
        <div className="flex flex-wrap gap-3">
          <span className="inline-flex items-center gap-1.5 font-bold text-emerald-700 dark:text-emerald-400" data-testid="bulk-succeeded">
            <CheckCircle2 className="w-4 h-4" /> {summary.succeeded} {bn ? "সম্পন্ন" : "succeeded"}
          </span>
          <span className={`inline-flex items-center gap-1.5 font-bold ${summary.failed ? "text-rose-700 dark:text-rose-400" : "text-slate-400"}`} data-testid="bulk-failed">
            <XCircle className="w-4 h-4" /> {summary.failed} {bn ? "ব্যর্থ" : "failed"}
          </span>
        </div>

        {summary.failures.length > 0 && (
          <ul className="max-h-64 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl" data-testid="bulk-failures">
            {summary.failures.map((f) => (
              <li key={String(f.id)} className="px-3 py-2">
                <p className="font-mono font-bold text-slate-900 dark:text-white">{f.label}</p>
                <p className="text-rose-700 dark:text-rose-400">
                  {f.message}
                  {f.code && <span className="ml-1.5 font-mono text-[10px] text-slate-400">{f.code}</span>}
                </p>
              </li>
            ))}
          </ul>
        )}

        <div className="flex justify-end pt-2 border-t border-slate-100 dark:border-slate-800">
          <button type="button" onClick={onClose} className={primaryButton} data-testid="bulk-close">
            {bn ? "বন্ধ করুন" : "Close"}
          </button>
        </div>
      </div>
    </Modal>
  );
}
