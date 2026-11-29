"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Laptop, LogOut, ShieldCheck } from "lucide-react";
import { AccountShell } from "@/components/account/AccountShell";
import { ConfirmModal } from "@/components/common/ConfirmModal";
import { ErrorState } from "@/components/common/ErrorState";
import { useToast } from "@/components/common/ToastProvider";
import { useAuth } from "@/context/AuthContext";
import { useLocale } from "@/context/LocaleContext";
import { formatDate } from "@/lib/formatters";
import { deviceLabel, otherSessionCount, serializeError, sessionsApi, type DeviceSession, type SerializedApiError } from "@/lib/api";

export default function AccountSecurityPage() {
  const { language } = useLocale();
  const { user } = useAuth();
  const toast = useToast();
  const bn = language === "bn";

  const [sessions, setSessions] = useState<DeviceSession[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<SerializedApiError | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [confirm, setConfirm] = useState<{ kind: "one"; session: DeviceSession } | { kind: "others" } | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!user) return;
    const controller = new AbortController();
    setLoading(true);
    sessionsApi
      .list(controller.signal)
      .then((r) => {
        setSessions(r);
        setError(null);
      })
      .catch((e) => !controller.signal.aborted && setError(serializeError(e)))
      .finally(() => !controller.signal.aborted && setLoading(false));
    return () => controller.abort();
  }, [user, reloadKey]);

  const reload = useCallback(() => setReloadKey((k) => k + 1), []);
  const others = otherSessionCount(sessions);

  const run = async () => {
    if (!confirm) return;
    setBusy(true);
    try {
      if (confirm.kind === "one") {
        await sessionsApi.revoke(confirm.session.id);
        toast.success(bn ? "ডিভাইসটি সাইন আউট হয়েছে" : "Device signed out");
      } else {
        const r = await sessionsApi.revokeOthers();
        toast.success(bn ? `${r.revoked}টি ডিভাইস সাইন আউট হয়েছে` : `Signed out ${r.revoked} other ${r.revoked === 1 ? "device" : "devices"}`);
      }
      setConfirm(null);
      reload();
    } catch (e) {
      toast.error(e);
      setConfirm(null);
      reload();
    } finally {
      setBusy(false);
    }
  };

  return (
    <AccountShell
      title={bn ? "নিরাপত্তা ও ডিভাইস" : "Security & Devices"}
      subtitle={bn ? "যেসব ডিভাইসে আপনার অ্যাকাউন্ট সাইন ইন করা আছে।" : "The devices where your account is signed in."}
      icon={<ShieldCheck className="w-5 h-5 text-emerald-600" />}
      signInPrompt={bn ? "নিরাপত্তা সেটিংস দেখতে সাইন ইন করুন" : "Sign in to see your devices"}
      action={
        others > 0 ? (
          <button type="button" onClick={() => setConfirm({ kind: "others" })} className="inline-flex items-center gap-1.5 border border-rose-200 dark:border-rose-900 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 font-bold text-xs px-4 py-2.5 rounded-xl transition" data-testid="revoke-others">
            <LogOut className="w-4 h-4" /> {bn ? "অন্য সব ডিভাইস সাইন আউট" : "Sign out all other devices"}
          </button>
        ) : undefined
      }
    >
      {error ? (
        <ErrorState error={error} onRetry={reload} />
      ) : loading ? (
        <div className="space-y-3" aria-busy="true">
          {[0, 1].map((i) => (
            <div key={i} className="h-20 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 animate-pulse" />
          ))}
        </div>
      ) : (
        <ul className="space-y-3" data-testid="session-list">
          {sessions.map((s) => (
            <li key={s.id} className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 flex items-center gap-4 text-xs" data-testid="session-row">
              <div className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-500 shrink-0">
                <Laptop className="w-5 h-5" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="font-bold text-slate-900 dark:text-white flex items-center gap-2 flex-wrap">
                  {deviceLabel(s, language)}
                  {s.current && <span className="bg-emerald-100 dark:bg-emerald-950/80 text-emerald-800 dark:text-emerald-300 text-[10px] font-bold px-2 py-0.5 rounded-full border border-emerald-200 dark:border-emerald-800">{bn ? "এই ডিভাইস" : "This device"}</span>}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {bn ? "সাইন ইন:" : "Signed in:"} {formatDate(s.created_at, language)}
                  {s.last_used_at && ` · ${bn ? "সর্বশেষ ব্যবহার:" : "Last active:"} ${formatDate(s.last_used_at, language)}`}
                </p>
              </div>
              {!s.current && (
                <button type="button" onClick={() => setConfirm({ kind: "one", session: s })} className="shrink-0 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 font-bold hover:bg-slate-100 dark:hover:bg-slate-800" data-testid="revoke-session">
                  {bn ? "সাইন আউট" : "Sign out"}
                </button>
              )}
            </li>
          ))}
          {sessions.length === 0 && <li className="text-xs text-slate-500 dark:text-slate-400">{bn ? "কোনো সক্রিয় সেশন নেই।" : "No active sessions."}</li>}
        </ul>
      )}

      {confirm && (
        <ConfirmModal
          title={confirm.kind === "one" ? (bn ? "ডিভাইসটি সাইন আউট করবেন?" : "Sign out this device?") : bn ? "অন্য সব ডিভাইস সাইন আউট করবেন?" : "Sign out all other devices?"}
          confirmLabel={bn ? "সাইন আউট" : "Sign out"}
          busy={busy}
          onConfirm={() => void run()}
          onClose={() => setConfirm(null)}
        >
          <p>
            {confirm.kind === "one"
              ? bn ? `"${deviceLabel(confirm.session, language)}" ডিভাইসে আবার সাইন ইন করতে হবে।` : `"${deviceLabel(confirm.session, language)}" will need to sign in again.`
              : bn ? `${others}টি ডিভাইস সাইন আউট হবে। এই ডিভাইসটি সাইন ইন থাকবে।` : `${others} ${others === 1 ? "device" : "devices"} will be signed out. This device stays signed in.`}
          </p>
        </ConfirmModal>
      )}
    </AccountShell>
  );
}
