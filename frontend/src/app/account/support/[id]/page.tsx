"use client";

import React, { use, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, LifeBuoy, Lock } from "lucide-react";
import { AccountShell } from "@/components/account/AccountShell";
import { ConfirmModal } from "@/components/common/ConfirmModal";
import { ErrorState } from "@/components/common/ErrorState";
import { PhotoPicker, type PickedPhoto } from "@/components/common/PhotoPicker";
import { useToast } from "@/components/common/ToastProvider";
import { TicketStatusPill, TicketThread } from "@/components/support/TicketThread";
import { FieldError, inputClass, primaryButton } from "@/components/admin/ui";
import { useAuth } from "@/context/AuthContext";
import { useLocale } from "@/context/LocaleContext";
import { formatDate } from "@/lib/formatters";
import { ApiError, MAX_ATTACHMENTS, classifySupportError, isClosed, pick, serializeError, supportApi, supportFailureText, type SerializedApiError, type Ticket } from "@/lib/api";

export default function AccountTicketPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { language } = useLocale();
  const { user } = useAuth();
  const toast = useToast();
  const bn = language === "bn";

  const [ticket, setTicket] = useState<Ticket | null>(null);
  const [error, setError] = useState<SerializedApiError | null>(null);
  const [loading, setLoading] = useState(true);
  const [reloadKey, setReloadKey] = useState(0);
  const [message, setMessage] = useState("");
  const [photos, setPhotos] = useState<PickedPhoto[]>([]);
  const [fieldError, setFieldError] = useState<string>();
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [closing, setClosing] = useState(false);

  useEffect(() => {
    if (!user) return;
    const controller = new AbortController();
    setLoading(true);
    supportApi
      .get(id, controller.signal)
      .then((t) => {
        setTicket(t);
        setError(null);
      })
      .catch((e) => !controller.signal.aborted && setError(serializeError(e)))
      .finally(() => !controller.signal.aborted && setLoading(false));
    return () => controller.abort();
  }, [id, user, reloadKey]);
  const reload = useCallback(() => setReloadKey((k) => k + 1), []);

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (message.trim().length < 2) return setFieldError(bn ? "বার্তা অন্তত ২ অক্ষরের হতে হবে।" : "Write at least 2 characters.");
    setFieldError(undefined);
    setFormError(null);
    setBusy(true);
    try {
      await supportApi.reply(id, message, photos.map((p) => p.id));
      setMessage("");
      setPhotos([]);
      reload();
    } catch (err) {
      const kind = classifySupportError(err);
      setFormError(supportFailureText(kind, language) ?? (err instanceof ApiError ? err.message : bn ? "পাঠানো যায়নি।" : "Could not send your message."));
      // A closed ticket (closed elsewhere meanwhile): show it as closed.
      if (kind === "ticket_closed") reload();
    } finally {
      setBusy(false);
    }
  };

  const close = async () => {
    setBusy(true);
    try {
      await supportApi.close(id);
      setClosing(false);
      toast.success(bn ? "টিকিট বন্ধ হয়েছে" : "Ticket closed");
      reload();
    } catch (e) {
      toast.error(e);
    } finally {
      setBusy(false);
    }
  };

  return (
    <AccountShell title={bn ? "টিকিট" : "Ticket"} icon={<LifeBuoy className="w-5 h-5 text-emerald-600" />} signInPrompt={bn ? "টিকিট দেখতে সাইন ইন করুন" : "Sign in to see this ticket"}>
      <Link href="/account/support" className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white">
        <ArrowLeft className="w-3.5 h-3.5" /> {bn ? "সব টিকিট" : "All tickets"}
      </Link>
      {error ? (
        <ErrorState error={error} onRetry={reload} />
      ) : loading && !ticket ? (
        <div className="h-48 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 animate-pulse" aria-busy="true" />
      ) : ticket ? (
        <>
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 text-xs space-y-1.5">
            <div className="flex items-center justify-between gap-3">
              <span className="font-mono font-black text-emerald-700 dark:text-emerald-400">{ticket.ticket_number}</span>
              <TicketStatusPill status={ticket.status} />
            </div>
            <h2 className="font-extrabold text-base text-slate-900 dark:text-white">{ticket.subject}</h2>
            <p className="text-slate-500 dark:text-slate-400">
              {pick(ticket.category, language)} · {formatDate(ticket.created_at, language)}
              {ticket.order && (
                <>
                  {" · "}
                  <Link href={`/account/orders/${ticket.order.id}`} className="font-bold text-emerald-600 dark:text-emerald-400 hover:underline">#{ticket.order.order_number}</Link>
                </>
              )}
            </p>
          </div>

          <TicketThread ticket={ticket} />

          {isClosed(ticket) ? (
            <div className="bg-slate-100 dark:bg-slate-900 rounded-2xl p-4 text-xs text-slate-600 dark:text-slate-400 flex items-center gap-2" data-testid="ticket-closed">
              <Lock className="w-4 h-4 shrink-0" />
              <span>
                {bn ? "এই টিকিট বন্ধ। আরও সাহায্য লাগলে " : "This ticket is closed. For more help, "}
                <Link href="/contact" className="font-bold text-emerald-600 dark:text-emerald-400 hover:underline">{bn ? "নতুন টিকিট খুলুন" : "open a new ticket"}</Link>.
              </span>
            </div>
          ) : (
            <form onSubmit={send} className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 space-y-3 text-xs" data-testid="reply-form">
              <label htmlFor="reply" className="font-bold text-slate-700 dark:text-slate-300">{bn ? "আপনার উত্তর" : "Your reply"}</label>
              <textarea id="reply" rows={3} value={message} maxLength={5000} onChange={(e) => setMessage(e.target.value)} className={inputClass} />
              <FieldError message={fieldError} />
              <PhotoPicker purpose="support" value={photos} onChange={setPhotos} max={MAX_ATTACHMENTS} label={bn ? "ছবি (ঐচ্ছিক)" : "Photos (optional)"} disabled={busy} />
              {formError && <p className="text-rose-600 dark:text-rose-400 font-semibold" role="alert" data-testid="reply-error">{formError}</p>}
              <div className="flex items-center justify-between">
                <button type="button" onClick={() => setClosing(true)} className="font-bold text-slate-500 hover:text-rose-600" data-testid="close-ticket">
                  {bn ? "টিকিট বন্ধ করুন" : "Close ticket"}
                </button>
                <button type="submit" disabled={busy} className={primaryButton} data-testid="reply-submit">{busy ? (bn ? "পাঠানো হচ্ছে..." : "Sending...") : bn ? "পাঠান" : "Send reply"}</button>
              </div>
            </form>
          )}
        </>
      ) : null}

      {closing && (
        <ConfirmModal title={bn ? "টিকিট বন্ধ করবেন?" : "Close this ticket?"} confirmLabel={bn ? "বন্ধ করুন" : "Close ticket"} busy={busy} onConfirm={() => void close()} onClose={() => setClosing(false)}>
          <p>{bn ? "বন্ধ করলে আর উত্তর দেওয়া যাবে না। দরকার হলে নতুন টিকিট খুলতে পারবেন।" : "You will not be able to reply once it is closed. You can open a new ticket if you need to."}</p>
        </ConfirmModal>
      )}
    </AccountShell>
  );
}
