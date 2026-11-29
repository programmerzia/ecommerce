"use client";

import React from "react";
import { Modal, ghostButton } from "@/components/admin/ui";
import { useLocale } from "@/context/LocaleContext";

/** A bilingual yes/no dialog for storefront pages (the admin ConfirmDialog is English only). */
export function ConfirmModal({ title, children, confirmLabel, busy, onConfirm, onClose }: { title: string; children: React.ReactNode; confirmLabel: string; busy: boolean; onConfirm: () => void; onClose: () => void }) {
  const { language } = useLocale();
  return (
    <Modal title={title} onClose={onClose}>
      <div className="text-xs text-slate-600 dark:text-slate-300 space-y-2">{children}</div>
      <div className="flex justify-end gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
        <button type="button" onClick={onClose} className={ghostButton}>
          {language === "bn" ? "বাতিল" : "Cancel"}
        </button>
        <button type="button" onClick={onConfirm} disabled={busy} className="px-5 py-2.5 text-xs text-white font-bold rounded-xl bg-red-600 hover:bg-red-500 disabled:opacity-60" data-testid="confirm-yes">
          {busy ? (language === "bn" ? "অপেক্ষা করুন..." : "Working...") : confirmLabel}
        </button>
      </div>
    </Modal>
  );
}
