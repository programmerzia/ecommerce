"use client";

import React, { createContext, useCallback, useContext, useMemo, useRef, useState } from "react";
import { AlertTriangle, CheckCircle2, X } from "lucide-react";
import { useLocale } from "@/context/LocaleContext";
import { describeError } from "@/lib/api/errors";

type ToastKind = "success" | "error";

interface ToastItem {
  id: number;
  kind: ToastKind;
  message: string;
  requestId?: string;
}

interface ToastContextType {
  success: (message: string) => void;
  /** Shows an ApiError (or any error). Unexpected ones carry the request id so support can find them. */
  error: (error: unknown) => void;
}

const ToastContext = createContext<ToastContextType | undefined>(undefined);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const { language } = useLocale();
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const nextId = useRef(1);

  const dismiss = useCallback((id: number) => setToasts((prev) => prev.filter((t) => t.id !== id)), []);

  const push = useCallback(
    (toast: Omit<ToastItem, "id">, ttl: number) => {
      const id = nextId.current++;
      setToasts((prev) => [...prev.slice(-3), { ...toast, id }]);
      setTimeout(() => dismiss(id), ttl);
    },
    [dismiss],
  );

  const value = useMemo<ToastContextType>(
    () => ({
      success: (message) => push({ kind: "success", message }, 4000),
      error: (error) => {
        const view = describeError(error, language);
        push(
          { kind: "error", message: view.unexpected ? `${view.title}. ${view.message}` : view.message, requestId: view.unexpected ? view.requestId : undefined },
          view.unexpected ? 10000 : 6000,
        );
      },
    }),
    [push, language],
  );

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div aria-live="polite" className="fixed bottom-20 md:bottom-6 right-4 z-[70] flex flex-col gap-2 w-[calc(100%-2rem)] max-w-sm pointer-events-none">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            role={toast.kind === "error" ? "alert" : "status"}
            className={`pointer-events-auto flex items-start gap-2.5 rounded-xl p-3 text-xs shadow-floating border animate-in fade-in slide-in-from-bottom-2 ${
              toast.kind === "error"
                ? "bg-white dark:bg-slate-900 border-rose-200 dark:border-rose-900 text-slate-800 dark:text-slate-100"
                : "bg-emerald-600 border-emerald-600 text-white"
            }`}
          >
            {toast.kind === "error" ? (
              <AlertTriangle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
            ) : (
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            )}
            <div className="flex-1 min-w-0">
              <p className="font-semibold leading-snug">{toast.message}</p>
              {toast.requestId && (
                <p className="mt-1 font-mono text-[10px] text-slate-500 dark:text-slate-400 break-all">
                  {language === "bn" ? "রিকোয়েস্ট আইডি" : "Request ID"}: {toast.requestId}
                </p>
              )}
            </div>
            <button type="button" onClick={() => dismiss(toast.id)} aria-label="Dismiss" className="opacity-70 hover:opacity-100 shrink-0">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextType {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast must be used inside <ToastProvider>");
  return ctx;
}
