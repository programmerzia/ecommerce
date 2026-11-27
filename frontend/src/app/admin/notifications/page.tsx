"use client";

import React, { useCallback, useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, MessageSquare, Save } from "lucide-react";
import { useToast } from "@/components/common/ToastProvider";
import { ErrorState } from "@/components/common/ErrorState";
import { useStaff } from "@/context/StaffContext";
import { formatDate } from "@/lib/formatters";
import {
  adminNotifications,
  ApiError,
  notificationEventLabel,
  serializeError,
  unknownPlaceholders,
  type NotificationLog,
  type NotificationTemplate,
  type PaginationMeta,
  type SerializedApiError,
} from "@/lib/api";

const inputClass = "w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs focus:outline-none focus:border-emerald-500";
const STATUS_CLASS: Record<string, string> = {
  sent: "bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300",
  queued: "bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300",
  failed: "bg-red-100 dark:bg-red-950/60 text-red-800 dark:text-red-300",
};

export default function AdminNotificationsPage() {
  const { can } = useStaff();
  const canManage = can("notifications.manage");

  const [templates, setTemplates] = useState<NotificationTemplate[] | null>(null);
  const [error, setError] = useState<SerializedApiError | null>(null);

  const loadTemplates = useCallback(() => {
    adminNotifications
      .templates()
      .then((t) => {
        setTemplates(t);
        setError(null);
      })
      .catch((e) => setError(serializeError(e)));
  }, []);
  useEffect(loadTemplates, [loadTemplates]);

  return (
    <div className="space-y-8 max-w-6xl">
      <div>
        <h1 className="text-xl font-black flex items-center gap-2">
          <MessageSquare className="w-5 h-5 text-emerald-600 dark:text-emerald-400" /> SMS Notifications
        </h1>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Message templates in English and Bangla, and the delivery log.</p>
      </div>

      {error && <ErrorState error={error} onRetry={loadTemplates} />}
      {!error && !templates && <div className="h-40 rounded-2xl bg-slate-100 dark:bg-slate-800 animate-pulse" aria-busy="true" />}

      {templates && (
        <section className="space-y-3" data-testid="templates">
          <h2 className="text-sm font-extrabold">Templates</h2>
          {templates.map((t) => (
            <TemplateCard key={t.id} template={t} canManage={canManage} onSaved={(saved) => setTemplates((list) => list?.map((x) => (x.id === saved.id ? saved : x)) ?? null)} />
          ))}
        </section>
      )}

      <LogSection events={templates?.map((t) => t.event) ?? []} />
    </div>
  );
}

function TemplateCard({ template, canManage, onSaved }: { template: NotificationTemplate; canManage: boolean; onSaved: (t: NotificationTemplate) => void }) {
  const toast = useToast();
  const [en, setEn] = useState(template.body_en);
  const [bn, setBn] = useState(template.body_bn);
  const [active, setActive] = useState(template.is_active);
  const [saving, setSaving] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const dirty = en !== template.body_en || bn !== template.body_bn || active !== template.is_active;
  const badEn = unknownPlaceholders(en, template.placeholders);
  const badBn = unknownPlaceholders(bn, template.placeholders);

  const save = async () => {
    setSaving(true);
    setFieldErrors({});
    try {
      const saved = await adminNotifications.updateTemplate(template.id, { body_en: en, body_bn: bn, is_active: active });
      onSaved(saved);
      toast.success(`${notificationEventLabel(template.event)} saved`);
    } catch (e) {
      if (e instanceof ApiError && e.status === 422) {
        const fields: Record<string, string> = {};
        for (const [k, v] of Object.entries(e.errors ?? {})) if (Array.isArray(v) && v.length) fields[k] = String(v[0]);
        setFieldErrors(fields);
        if (Object.keys(fields).length === 0) toast.error(e);
      } else {
        toast.error(e);
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3 text-xs" data-testid={`template-${template.event}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="font-bold text-sm">{notificationEventLabel(template.event)}</p>
          <p className="font-mono text-[10px] text-slate-400 dark:text-slate-500">{template.event} · {template.channel}</p>
        </div>
        <label className="inline-flex items-center gap-2 font-bold">
          <input type="checkbox" checked={active} disabled={!canManage} onChange={(e) => setActive(e.target.checked)} className="accent-emerald-600" data-testid="template-active" />
          Active
        </label>
      </div>

      <p className="text-[11px] text-slate-500 dark:text-slate-400">
        Allowed placeholders:{" "}
        {template.placeholders.map((p) => (
          <code key={p} className="font-mono bg-slate-100 dark:bg-slate-800 px-1 py-0.5 rounded mr-1">{`{${p}}`}</code>
        ))}
      </p>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div>
          <label className="block font-bold mb-1" htmlFor={`en-${template.id}`}>English</label>
          <textarea id={`en-${template.id}`} rows={3} maxLength={320} value={en} readOnly={!canManage} onChange={(e) => setEn(e.target.value)} className={`${inputClass} resize-none`} data-testid="template-body-en" />
          {badEn.length > 0 && <p className="text-[11px] text-amber-700 dark:text-amber-400 mt-1">Not allowed here: {badEn.map((p) => `{${p}}`).join(", ")}</p>}
          {fieldErrors.body_en && <p className="text-[11px] text-red-600 dark:text-red-400 mt-1" data-testid="template-error-en">{fieldErrors.body_en}</p>}
        </div>
        <div>
          <label className="block font-bold mb-1" htmlFor={`bn-${template.id}`}>Bangla</label>
          <textarea id={`bn-${template.id}`} rows={3} maxLength={320} value={bn} readOnly={!canManage} onChange={(e) => setBn(e.target.value)} className={`${inputClass} resize-none`} data-testid="template-body-bn" />
          {badBn.length > 0 && <p className="text-[11px] text-amber-700 dark:text-amber-400 mt-1">Not allowed here: {badBn.map((p) => `{${p}}`).join(", ")}</p>}
          {fieldErrors.body_bn && <p className="text-[11px] text-red-600 dark:text-red-400 mt-1" data-testid="template-error-bn">{fieldErrors.body_bn}</p>}
        </div>
      </div>

      {fieldErrors.is_active && <p className="text-[11px] text-red-600 dark:text-red-400">{fieldErrors.is_active}</p>}

      {canManage && (
        <div className="flex items-center justify-between">
          <span className="text-[10px] text-slate-400 dark:text-slate-500">Updated {formatDate(template.updated_at, "en")}</span>
          <button type="button" onClick={() => void save()} disabled={!dirty || saving} className="inline-flex items-center gap-1.5 font-bold px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white" data-testid="template-save">
            <Save className="w-3.5 h-3.5" /> {saving ? "Saving..." : "Save"}
          </button>
        </div>
      )}
    </div>
  );
}

function LogSection({ events }: { events: string[] }) {
  const [status, setStatus] = useState("all");
  const [event, setEvent] = useState("all");
  const [recipientInput, setRecipientInput] = useState("");
  const [recipient, setRecipient] = useState("");
  const [page, setPage] = useState(1);
  const [rows, setRows] = useState<NotificationLog[]>([]);
  const [meta, setMeta] = useState<PaginationMeta | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<SerializedApiError | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    const t = setTimeout(() => {
      setRecipient(recipientInput);
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [recipientInput]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    adminNotifications
      .logs({ status, event, recipient, page })
      .then((r) => {
        if (cancelled) return;
        setRows(r.items);
        setMeta(r.meta);
        setError(null);
      })
      .catch((e) => !cancelled && setError(serializeError(e)))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [status, event, recipient, page, reloadKey]);

  return (
    <section className="space-y-3" data-testid="logs">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h2 className="text-sm font-extrabold">Delivery log</h2>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} className={`${inputClass} w-auto`} aria-label="Status" data-testid="log-status">
            <option value="all">All statuses</option>
            <option value="queued">Queued</option>
            <option value="sent">Sent</option>
            <option value="failed">Failed</option>
          </select>
          <select value={event} onChange={(e) => { setEvent(e.target.value); setPage(1); }} className={`${inputClass} w-auto`} aria-label="Event" data-testid="log-event">
            <option value="all">All events</option>
            {events.map((ev) => <option key={ev} value={ev}>{notificationEventLabel(ev)}</option>)}
          </select>
          <input value={recipientInput} onChange={(e) => setRecipientInput(e.target.value)} placeholder="Recipient phone" inputMode="tel" className={`${inputClass} w-40 font-mono`} aria-label="Recipient" data-testid="log-recipient" />
          <button type="button" onClick={() => setReloadKey((k) => k + 1)} className="font-bold px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800">Refresh</button>
        </div>
      </div>

      {error && <ErrorState error={error} onRetry={() => setReloadKey((k) => k + 1)} />}

      {!error && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl divide-y divide-slate-100 dark:divide-slate-800" aria-busy={loading}>
          {!loading && rows.length === 0 && <p className="p-6 text-center text-xs text-slate-500 dark:text-slate-400">No messages match.</p>}
          {rows.map((r) => (
            <div key={r.id} className="p-4 text-xs space-y-1" data-testid="log-row">
              <div className="flex flex-wrap items-center gap-2">
                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${STATUS_CLASS[r.status] ?? ""}`}>{r.status}</span>
                <span className="font-bold">{notificationEventLabel(r.event)}</span>
                <span className="font-mono text-slate-500 dark:text-slate-400">{r.recipient}</span>
                <span className="text-[10px] uppercase text-slate-400">{r.locale}</span>
                <span className="ml-auto text-[11px] text-slate-400 dark:text-slate-500">{formatDate(r.sent_at ?? r.created_at, "en")}</span>
              </div>
              <p className="text-slate-700 dark:text-slate-300">{r.body}</p>
              {r.error && <p className="text-red-600 dark:text-red-400">Error: {r.error}</p>}
            </div>
          ))}
        </div>
      )}

      {meta && meta.last_page > 1 && (
        <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
          <span>Page {meta.current_page} of {meta.last_page} · {meta.total} messages</span>
          <div className="flex gap-2">
            <button onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page <= 1 || loading} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 font-bold disabled:opacity-40"><ChevronLeft className="w-3.5 h-3.5" /> Previous</button>
            <button onClick={() => setPage((p) => Math.min(meta.last_page, p + 1))} disabled={page >= meta.last_page || loading} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 font-bold disabled:opacity-40">Next <ChevronRight className="w-3.5 h-3.5" /></button>
          </div>
        </div>
      )}
    </section>
  );
}
