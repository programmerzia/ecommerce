"use client";

/**
 * Drawer: a right-hand panel for detail views (customer, audit entry, quick order view).
 *   <Drawer open={!!selected} title="Customer" subtitle="..." onClose={...} footer={<buttons/>}>...</Drawer>
 * Closes on Escape, on a click on the backdrop and on the X. It locks page scroll while open and returns focus to the panel on open.
 * Renders nothing when `open` is false. `width` is a Tailwind max-width class (default "max-w-xl").
 */

import React, { useEffect, useRef } from "react";
import { X } from "lucide-react";
import { tr, useAdminLanguage, type Bi } from "./i18n";

export function Drawer({
  open,
  title,
  subtitle,
  onClose,
  children,
  footer,
  width = "max-w-xl",
}: {
  open: boolean;
  title: Bi;
  subtitle?: Bi;
  onClose: () => void;
  children: React.ReactNode;
  footer?: React.ReactNode;
  width?: string;
}) {
  const language = useAdminLanguage();
  const panel = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onCloseRef.current();
    document.addEventListener("keydown", onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    panel.current?.focus();
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = previous;
    };
  }, [open]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label={tr(title, language)}>
      <div className="absolute inset-0 bg-black/50 backdrop-blur-[2px]" onClick={onClose} data-testid="drawer-backdrop" />
      <div ref={panel} tabIndex={-1} className={`relative w-full ${width} h-full bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col outline-none`}>
        <div className="flex items-start justify-between gap-3 px-5 py-4 border-b border-slate-100 dark:border-slate-800">
          <div className="min-w-0">
            <h2 className="font-extrabold text-base text-slate-900 dark:text-white truncate">{tr(title, language)}</h2>
            {subtitle && <p className="text-xs text-slate-500 dark:text-slate-400">{tr(subtitle, language)}</p>}
          </div>
          <button type="button" onClick={onClose} aria-label={language === "bn" ? "বন্ধ করুন" : "Close"} className="p-1 text-slate-400 hover:text-slate-900 dark:hover:text-white">
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-5 py-4 text-xs space-y-4">{children}</div>
        {footer && <div className="px-5 py-3 border-t border-slate-100 dark:border-slate-800 flex justify-end gap-2">{footer}</div>}
      </div>
    </div>
  );
}
