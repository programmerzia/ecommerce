"use client";

import React from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, RotateCcw } from "lucide-react";
import { useLocale } from "@/context/LocaleContext";
import { describeError, type SerializedApiError } from "@/lib/api/errors";

interface ErrorStateProps {
  /** A serialised ApiError from `settle()` on the server, or an Error caught on the client. */
  error: SerializedApiError | Error;
  /** Custom retry (client fetches). Default: refresh the server-rendered route. */
  onRetry?: () => void;
  /** Digest of a server render failure; shown when there is no request id. */
  digest?: string;
}

/** The one in-page error panel for failed API reads: message, request id when unexpected, try again. */
export function ErrorState({ error, onRetry, digest }: ErrorStateProps) {
  const { language } = useLocale();
  const router = useRouter();
  const view = describeError(error, language);
  const reference = view.requestId ?? digest;

  return (
    <div role="alert" className="bg-white dark:bg-slate-900 rounded-2xl p-10 text-center border border-slate-200 dark:border-slate-800 space-y-3 transition-colors">
      <div className="mx-auto w-11 h-11 rounded-full bg-rose-50 dark:bg-rose-950/50 text-rose-500 flex items-center justify-center">
        <AlertTriangle className="w-5 h-5" />
      </div>
      <p className="text-base font-bold text-slate-800 dark:text-white">{view.title}</p>
      <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto">{view.message}</p>
      {view.unexpected && reference && (
        <p className="text-[11px] font-mono text-slate-400 dark:text-slate-500 break-all">
          {language === "bn" ? "রিকোয়েস্ট আইডি" : "Request ID"}: {reference}
        </p>
      )}
      {view.retryable && (
        <button
          type="button"
          onClick={onRetry ?? (() => router.refresh())}
          className="inline-flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs px-4 py-2 rounded-lg transition"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          {language === "bn" ? "আবার চেষ্টা করুন" : "Try again"}
        </button>
      )}
    </div>
  );
}
