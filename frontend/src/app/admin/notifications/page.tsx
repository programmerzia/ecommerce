"use client";

import React, { useCallback, useEffect, useState } from "react";
import { MessageSquare, RotateCw, Save } from "lucide-react";
import { useToast } from "@/components/common/ToastProvider";
import { ErrorState } from "@/components/common/ErrorState";
import { useStaff } from "@/context/StaffContext";
import { useLocale } from "@/context/LocaleContext";
import { DataTable, type Column } from "@/components/admin/DataTable";
import { FilterBar } from "@/components/admin/FilterBar";
import { Drawer } from "@/components/admin/Drawer";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { usePagedList } from "@/components/admin/ui";
import { formatDate } from "@/lib/formatters";
import {
  adminNotifications,
  ApiError,
  canResend,
  notificationEventLabel,
  serializeError,
  unknownPlaceholders,
  type NotificationLog,
  type NotificationTemplate,
  type SerializedApiError,
} from "@/lib/api";

const inputClass = "w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs focus:outline-none focus:border-emerald-500";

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

      <LogSection events={templates?.map((t) => t.event) ?? []} canManage={canManage} />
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

const when = (iso: string | null) =>
  iso ? new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Dhaka" }).format(new Date(iso)) : "-";

function LogSection({ events, canManage }: { events: string[]; canManage: boolean }) {
  const { language } = useLocale();
  const bn = language === "bn";
  const toast = useToast();
  const [open, setOpen] = useState<NotificationLog | null>(null);
  const [resending, setResending] = useState<number | null>(null);

  // the API filters by status, event and recipient (phone prefix); it has no date filter, so there is no date range here
  const list = usePagedList((page, signal, { filters }) => adminNotifications.logs({ status: filters.status, event: filters.event, recipient: filters.recipient, page }), "");

  const resend = async (log: NotificationLog) => {
    setResending(log.id);
    try {
      await adminNotifications.resend(log.id);
      toast.success(bn ? "মেসেজটি আবার কিউতে দেওয়া হয়েছে" : "Message queued again");
      setOpen(null);
    } catch (e) {
      // 409 NOTIFICATION_NOT_RESENDABLE: somebody already resent it, or it was never failed; show the API's reason and refresh
      toast.error(e instanceof ApiError && e.code === "NOTIFICATION_NOT_RESENDABLE" ? new ApiError(e.code, bn ? "শুধু ব্যর্থ মেসেজ আবার পাঠানো যায়। তালিকা হালনাগাদ করা হলো।" : e.message || "Only a failed message can be sent again. The list was refreshed.", e.status) : e);
    } finally {
      setResending(null);
      list.reload();
    }
  };

  const columns: Column<NotificationLog>[] = [
    { key: "status", header: { en: "Status", bn: "অবস্থা" }, cell: (r) => <StatusBadge status={r.status} /> },
    { key: "event", header: { en: "Event", bn: "ইভেন্ট" }, cell: (r) => <span className="font-bold">{notificationEventLabel(r.event)}</span> },
    { key: "recipient", header: { en: "Recipient", bn: "প্রাপক" }, cell: (r) => <span className="font-mono">{r.recipient}</span> },
    { key: "body", header: { en: "Message", bn: "মেসেজ" }, cell: (r) => <span className="line-clamp-1 max-w-xs inline-block align-bottom">{r.body}</span> },
    { key: "when", header: { en: "When (Dhaka)", bn: "কখন (ঢাকা)" }, cell: (r) => <span className="whitespace-nowrap text-slate-500">{when(r.sent_at ?? r.created_at)}</span> },
    {
      key: "actions",
      header: "",
      align: "right",
      cell: (r) =>
        canManage && canResend(r) ? (
          <button type="button" onClick={() => void resend(r)} disabled={resending === r.id} className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-bold rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50" data-testid="log-resend">
            <RotateCw className="w-3 h-3" /> {bn ? "আবার পাঠান" : "Resend"}
          </button>
        ) : null,
    },
  ];

  return (
    <section className="space-y-3" data-testid="logs">
      <h2 className="text-sm font-extrabold">{bn ? "ডেলিভারি লগ" : "Delivery log"}</h2>
      <FilterBar
        values={list.filters}
        onChange={list.setFilters}
        search={{ key: "recipient", placeholder: { en: "Recipient phone (starts with)", bn: "প্রাপকের ফোন (শুরু)" } }}
        selects={[
          {
            key: "status",
            label: { en: "Status", bn: "অবস্থা" },
            options: [
              { value: "queued", label: { en: "Queued", bn: "কিউতে" } },
              { value: "sent", label: { en: "Sent", bn: "পাঠানো হয়েছে" } },
              { value: "failed", label: { en: "Failed", bn: "ব্যর্থ" } },
            ],
          },
          { key: "event", label: { en: "Event", bn: "ইভেন্ট" }, options: events.map((ev) => ({ value: ev, label: notificationEventLabel(ev) })) },
        ]}
      />

      {list.error ? (
        <ErrorState error={list.error} onRetry={list.reload} />
      ) : (
        <DataTable
          columns={columns}
          rows={list.items}
          rowKey={(r) => r.id}
          loading={list.loading}
          meta={list.meta}
          onPage={list.setPage}
          onRowClick={setOpen}
          caption={{ en: "Notification delivery log", bn: "নোটিফিকেশন ডেলিভারি লগ" }}
          emptyTitle={{ en: "No messages match", bn: "কোনো মেসেজ মেলেনি" }}
          rowProps={() => ({ "data-testid": "log-row" })}
        />
      )}

      <Drawer open={open !== null} onClose={() => setOpen(null)} title={open ? notificationEventLabel(open.event) : ""} subtitle={open ? when(open.sent_at ?? open.created_at) : undefined}>
        {open && (
          <div className="space-y-4" data-testid="log-detail">
            <dl className="grid grid-cols-2 gap-x-4 gap-y-3">
              <Field label={bn ? "অবস্থা" : "Status"}><StatusBadge status={open.status} /></Field>
              <Field label={bn ? "প্রাপক" : "Recipient"}><span className="font-mono">{open.recipient}</span></Field>
              <Field label={bn ? "ড্রাইভার" : "Driver"}>{open.driver || "-"}</Field>
              <Field label={bn ? "ভাষা" : "Language"}>{open.locale.toUpperCase()}</Field>
              <Field label={bn ? "প্রোভাইডার রেফারেন্স" : "Provider reference"}><span className="font-mono break-all">{open.provider_message_id || "-"}</span></Field>
              <Field label={bn ? "তৈরি" : "Created"}>{when(open.created_at)}</Field>
            </dl>
            <div>
              <p className="text-[10px] font-bold uppercase text-slate-400 mb-1">{bn ? "পূর্ণ মেসেজ" : "Full message"}</p>
              <p className="whitespace-pre-wrap rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-3 text-slate-800 dark:text-slate-200">{open.body}</p>
            </div>
            {open.error && (
              <div>
                <p className="text-[10px] font-bold uppercase text-slate-400 mb-1">{bn ? "ত্রুটি" : "Error"}</p>
                <p className="rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900 p-3 text-red-800 dark:text-red-300 break-words" data-testid="log-error">{open.error}</p>
              </div>
            )}
            {canManage && canResend(open) && (
              <button type="button" onClick={() => void resend(open)} disabled={resending === open.id} className="inline-flex items-center gap-1.5 font-bold px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white" data-testid="log-resend-drawer">
                <RotateCw className="w-3.5 h-3.5" /> {resending === open.id ? (bn ? "পাঠানো হচ্ছে..." : "Sending...") : bn ? "আবার পাঠান" : "Resend"}
              </button>
            )}
          </div>
        )}
      </Drawer>
    </section>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-[10px] font-bold uppercase text-slate-400">{label}</dt>
      <dd className="text-slate-800 dark:text-slate-200">{children}</dd>
    </div>
  );
}
