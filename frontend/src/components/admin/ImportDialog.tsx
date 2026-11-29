"use client";

/**
 * ImportDialog: a CSV import that always runs the dry run first.
 *   1. choose the file (and the mode, when the import has one)
 *   2. "Check file" sends it with dry_run: nothing is written; the report shows rows ok and rows with errors
 *   3. "Apply" sends it again for real; only offered after a clean dry run (no rows in error) with something to change
 * Changing the file or the mode throws the report away, so the confirm always matches what was checked. The two calls are the
 * caller's `run(file, mode, dryRun)`; it returns the normalised `ImportReport` (lib/api/bulk.ts).
 */

import React, { useRef, useState } from "react";
import { Download, FileUp, Loader2 } from "lucide-react";
import { useToast } from "@/components/common/ToastProvider";
import { canConfirmImport, csvBlob, saveBlob, type ImportReport } from "@/lib/api";
import { Modal, ghostButton, inputClass, labelClass, primaryButton, smallButton } from "./ui";
import { tr, useAdminLanguage, type Bi } from "./i18n";

export interface ImportDialogProps {
  title: Bi;
  /** One or two sentences about the file: its columns and what an import does. */
  hint: Bi;
  /** Header and example rows for the downloadable template. */
  template: { filename: string; text: string };
  modes?: { value: string; label: Bi; help?: Bi }[];
  run: (file: File, mode: string, dryRun: boolean) => Promise<ImportReport>;
  /** Called once after a real run, with its report. */
  onApplied: (report: ImportReport) => void;
  onClose: () => void;
}

const MAX_BYTES = 5 * 1024 * 1024;

export function ImportDialog({ title, hint, template, modes, run, onApplied, onClose }: ImportDialogProps) {
  const language = useAdminLanguage();
  const bn = language === "bn";
  const toast = useToast();
  const input = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [mode, setMode] = useState(modes?.[0]?.value ?? "");
  const [report, setReport] = useState<ImportReport | null>(null);
  const [busy, setBusy] = useState<"check" | "apply" | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);

  const reset = () => setReport(null);

  const pick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const next = e.target.files?.[0] ?? null;
    reset();
    setFileError(null);
    if (next && next.size > MAX_BYTES) {
      setFile(null);
      setFileError(bn ? "ফাইলটি ৫ এমবির বেশি।" : "The file is over 5 MB.");
      return;
    }
    setFile(next);
  };

  const go = async (dryRun: boolean) => {
    if (!file) return;
    setBusy(dryRun ? "check" : "apply");
    try {
      const result = await run(file, mode, dryRun);
      setReport(result);
      if (!dryRun) onApplied(result);
    } catch (e) {
      toast.error(e);
    } finally {
      setBusy(null);
    }
  };

  const canApply = canConfirmImport(report);
  const done = report !== null && !report.dryRun;
  const modeHelp = modes?.find((m) => m.value === mode)?.help;

  return (
    <Modal title={tr(title, language)} subtitle={tr(hint, language)} onClose={onClose} wide>
      <div className="space-y-4 text-xs" data-testid="import-dialog">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className={labelClass} htmlFor="imp-file">{bn ? "সিএসভি ফাইল" : "CSV file"}</label>
            <input id="imp-file" ref={input} type="file" accept=".csv,text/csv" onChange={pick} className={inputClass} data-testid="import-file" />
            {fileError && <p className="text-[11px] text-rose-600 dark:text-rose-400 mt-1" role="alert">{fileError}</p>}
            <button type="button" onClick={() => saveBlob(csvBlob(template.text), template.filename)} className="mt-1.5 inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-bold hover:underline" data-testid="import-template">
              <Download className="w-3 h-3" /> {bn ? "টেমপ্লেট ডাউনলোড" : "Download template"}
            </button>
          </div>
          {modes && (
            <div>
              <label className={labelClass} htmlFor="imp-mode">{bn ? "মোড" : "Mode"}</label>
              <select id="imp-mode" value={mode} onChange={(e) => { setMode(e.target.value); reset(); }} className={inputClass} data-testid="import-mode">
                {modes.map((m) => <option key={m.value} value={m.value}>{tr(m.label, language)}</option>)}
              </select>
              {modeHelp && <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">{tr(modeHelp, language)}</p>}
            </div>
          )}
        </div>

        {report && (
          <div className="space-y-2" data-testid="import-report">
            <div className="flex flex-wrap gap-4 font-bold">
              <span>{report.total} {bn ? "সারি" : "rows"}</span>
              <span className="text-emerald-700 dark:text-emerald-400" data-testid="import-valid">{report.validRows} {bn ? "ঠিক আছে" : "ok"}</span>
              <span className={report.errorRows ? "text-rose-700 dark:text-rose-400" : "text-slate-400"} data-testid="import-errors">{report.errorRows} {bn ? "ত্রুটি" : "with errors"}</span>
              {done && <span data-testid="import-applied">{report.applied} {bn ? "প্রয়োগ হয়েছে" : "applied"}</span>}
            </div>
            {report.dryRun && report.errorRows > 0 && (
              <p className="text-amber-700 dark:text-amber-400">{bn ? "ত্রুটিগুলো ঠিক করে ফাইল আবার বেছে নিন। ত্রুটি থাকলে প্রয়োগ করা যায় না।" : "Fix the rows with errors and choose the file again. Nothing is applied while a row has an error."}</p>
            )}
            {report.dryRun && report.errorRows === 0 && report.changing === 0 && <p className="text-slate-500">{bn ? "কিছু বদলানোর নেই।" : "Nothing would change."}</p>}
            <div className="max-h-64 overflow-y-auto border border-slate-200 dark:border-slate-800 rounded-xl">
              <table className="w-full text-left">
                <thead className="sticky top-0 bg-slate-50 dark:bg-slate-950 text-[10px] uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-3 py-2">{bn ? "সারি" : "Row"}</th>
                    <th className="px-3 py-2">SKU</th>
                    <th className="px-3 py-2">{bn ? "পরিবর্তন" : "Change"}</th>
                    <th className="px-3 py-2">{bn ? "ফল" : "Result"}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {report.rows.map((r) => (
                    <tr key={`${r.row}-${r.key}`} className={r.status === "error" ? "bg-rose-50/60 dark:bg-rose-950/20" : ""} data-testid={r.status === "error" ? "import-row-error" : "import-row"}>
                      <td className="px-3 py-1.5 font-mono">{r.row}</td>
                      <td className="px-3 py-1.5 font-mono font-bold">{r.key}</td>
                      <td className="px-3 py-1.5 font-mono">{r.detail}</td>
                      <td className={`px-3 py-1.5 ${r.status === "error" ? "text-rose-700 dark:text-rose-400" : ""}`}>{r.status === "error" ? r.message : r.message || r.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        <div className="flex flex-wrap justify-end gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
          <button type="button" onClick={onClose} className={ghostButton}>{done ? (bn ? "বন্ধ করুন" : "Close") : bn ? "বাতিল" : "Cancel"}</button>
          {!done && (
            <button type="button" onClick={() => void go(true)} disabled={!file || busy !== null} className={`${smallButton} inline-flex items-center gap-1.5 py-2.5 px-4`} data-testid="import-check">
              {busy === "check" ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <FileUp className="w-3.5 h-3.5" />} {bn ? "ফাইল যাচাই করুন" : "Check file"}
            </button>
          )}
          {!done && (
            <button type="button" onClick={() => void go(false)} disabled={!canApply || busy !== null} className={primaryButton} data-testid="import-apply">
              {busy === "apply" ? (bn ? "প্রয়োগ হচ্ছে..." : "Applying...") : report?.dryRun ? `${bn ? "প্রয়োগ করুন" : "Apply"} (${report.changing})` : bn ? "প্রয়োগ করুন" : "Apply"}
            </button>
          )}
        </div>
      </div>
    </Modal>
  );
}
