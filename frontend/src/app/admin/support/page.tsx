"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ExternalLink, Lock, Paperclip } from "lucide-react";
import { useToast } from "@/components/common/ToastProvider";
import { ErrorState } from "@/components/common/ErrorState";
import { Lightbox } from "@/components/common/Lightbox";
import { useStaff } from "@/context/StaffContext";
import { useAdminLanguage, tr } from "@/components/admin/i18n";
import {
  EMPTY_TICKET_COUNTS,
  PRIORITY_LABEL,
  TICKET_CATEGORIES,
  TICKET_PRIORITIES,
  TICKET_STATUSES,
  TICKET_STATUS_LABEL,
  adminStaff,
  adminSupport,
  classifySupportError,
  messageKind,
  pick,
  supportFailureText,
  type AdminTicket,
  type StaffMember,
  type TicketCounts,
  type TicketPriority,
  type TicketStatus,
} from "@/lib/api";
import { FlashBar, NoPermission, PageHeading, inputClass, labelClass, primaryButton, useFlash, usePagedList } from "@/components/admin/ui";
import { DataTable, type Column } from "@/components/admin/DataTable";
import { FilterBar } from "@/components/admin/FilterBar";
import { Drawer } from "@/components/admin/Drawer";
import { Tabs } from "@/components/admin/Tabs";
import { badgeClass, type BadgeTone } from "@/components/admin/StatusBadge";

const STATUS_TONE: Record<TicketStatus, BadgeTone> = { open: "info", pending_customer: "warning", resolved: "success", closed: "neutral" };
const PRIORITY_TONE: Record<TicketPriority, BadgeTone> = { low: "neutral", normal: "neutral", high: "warning", urgent: "danger" };

const formatWhen = (iso: string | null): string =>
  iso ? new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Dhaka" }).format(new Date(iso)) : "-";

function Pill({ tone, children }: { tone: BadgeTone; children: React.ReactNode }) {
  return <span className={`inline-block text-[10px] font-bold px-2.5 py-0.5 rounded-full whitespace-nowrap ${badgeClass(tone)}`}>{children}</span>;
}

export default function AdminSupportPage() {
  const { staff: me, can } = useStaff();
  const language = useAdminLanguage();
  const toast = useToast();
  const bn = language === "bn";
  const canView = can("support.view");
  const canReply = can("support.reply");

  const [counts, setCounts] = useState<TicketCounts>(EMPTY_TICKET_COUNTS);
  const [open, setOpen] = useState<AdminTicket | null>(null);
  const [team, setTeam] = useState<{ id: number; name: string }[]>(me ? [{ id: me.id, name: me.name }] : []);
  const [flashMessage, flash] = useFlash();

  // Who a ticket can be assigned to: all staff when the viewer may list them, otherwise just themselves.
  const canListStaff = can("staff.view");
  useEffect(() => {
    if (!canListStaff) return;
    adminStaff
      .list({ isActive: "1", perPage: 100 })
      .then((r) => setTeam(r.items.map((m: StaffMember) => ({ id: m.id, name: m.name }))))
      .catch(() => {
        // the assignee list stays at the signed-in staff member
      });
  }, [canListStaff]);

  const list = usePagedList(
    async (page, signal, { filters }) => {
      const r = await adminSupport.list({ status: filters.status, category: filters.category, assignee: filters.assignee, q: filters.q, page, perPage: 20 }, signal);
      setCounts(r.counts);
      return r;
    },
    "",
    canView,
    { initialFilters: { status: "open" } },
  );

  if (!canView) return <NoPermission what="view support tickets" />;

  const tab = list.filters.status ?? "";
  const total = counts.open + counts.pending_customer + counts.resolved + counts.closed;
  // The API has no priority filter yet: it narrows the page that was loaded.
  const rows = list.filters.priority ? list.items.filter((t) => t.priority === list.filters.priority) : list.items;

  const merge = (updated: AdminTicket) => {
    list.setItems((items) => items.map((t) => (t.id === updated.id ? { ...t, ...updated, messages: undefined } : t)));
    setOpen((current) => (current && current.id === updated.id ? { ...current, ...updated } : current));
  };

  const columns: Column<AdminTicket>[] = [
    {
      key: "ticket",
      header: { en: "Ticket", bn: "টিকিট" },
      cell: (t) => (
        <div className="max-w-sm">
          <span className="font-mono font-black text-emerald-700 dark:text-emerald-400">{t.ticket_number}</span>
          <p className="font-bold text-slate-900 dark:text-white truncate">{t.subject}</p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">{pick(t.category, language)}{t.order && ` · #${t.order.order_number}`}</p>
        </div>
      ),
    },
    {
      key: "customer",
      header: { en: "Customer", bn: "কাস্টমার" },
      cell: (t) => (
        <div>
          <p className="font-semibold text-slate-800 dark:text-slate-200">
            {t.customer.name} {t.customer.is_guest && <span className="text-[10px] text-slate-400">({bn ? "গেস্ট" : "guest"})</span>}
          </p>
          <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400">{t.customer.phone}</p>
        </div>
      ),
    },
    { key: "status", header: { en: "Status", bn: "অবস্থা" }, cell: (t) => <Pill tone={STATUS_TONE[t.status]}>{pick(TICKET_STATUS_LABEL[t.status], language)}</Pill> },
    { key: "priority", header: { en: "Priority", bn: "অগ্রাধিকার" }, cell: (t) => <Pill tone={PRIORITY_TONE[t.priority]}>{pick(PRIORITY_LABEL[t.priority], language)}</Pill> },
    { key: "assignee", header: { en: "Assigned", bn: "দায়িত্বে" }, cell: (t) => <span className="text-slate-600 dark:text-slate-400">{t.assigned_to?.name ?? "-"}</span> },
    { key: "last", header: { en: "Last message", bn: "সর্বশেষ বার্তা" }, cell: (t) => <span className="text-[11px] text-slate-500 dark:text-slate-400 whitespace-nowrap">{formatWhen(t.last_message_at)}</span> },
  ];

  return (
    <div className="max-w-7xl mx-auto space-y-5">
      <PageHeading eyebrow="Customers" title={bn ? "সাপোর্ট" : "Support"} subtitle={bn ? "কাস্টমারের টিকিট ও যোগাযোগ ফর্মের বার্তা।" : "Customer tickets and contact-form messages."} />
      <FlashBar message={flashMessage} />

      <Tabs
        tabs={[
          ...TICKET_STATUSES.map((s) => ({ id: s, label: TICKET_STATUS_LABEL[s], count: counts[s] })),
          { id: "", label: { en: "All", bn: "সব" }, count: total },
        ]}
        value={tab}
        onChange={(id) => list.setFilter("status", id)}
        label={{ en: "Ticket status", bn: "টিকিটের অবস্থা" }}
      />

      <FilterBar
        values={list.filters}
        onChange={list.setFilters}
        search={{ placeholder: { en: "Ticket number, subject, name or phone", bn: "টিকিট নম্বর, বিষয়, নাম বা ফোন" } }}
        selects={[
          { key: "category", label: { en: "Category", bn: "বিষয়" }, allLabel: { en: "All categories", bn: "সব বিষয়" }, options: TICKET_CATEGORIES.map((c) => ({ value: c.code, label: { en: c.en, bn: c.bn } })) },
          { key: "assignee", label: { en: "Assignee", bn: "দায়িত্বে" }, allLabel: { en: "Anyone", bn: "যে কেউ" }, options: [{ value: "none", label: { en: "Unassigned", bn: "কেউ নয়" } }, ...team.map((m) => ({ value: String(m.id), label: m.name }))] },
          { key: "priority", label: { en: "Priority", bn: "অগ্রাধিকার" }, allLabel: { en: "Any priority", bn: "যেকোনো অগ্রাধিকার" }, options: TICKET_PRIORITIES.map((p) => ({ value: p, label: PRIORITY_LABEL[p] })) },
        ]}
      />

      {list.error ? (
        <ErrorState error={list.error} onRetry={list.reload} />
      ) : (
        <DataTable
          caption={{ en: "Support tickets", bn: "সাপোর্ট টিকিট" }}
          columns={columns}
          rows={rows}
          rowKey={(t) => t.id}
          loading={list.loading}
          onRowClick={(t) => setOpen(t)}
          rowProps={(t) => ({ "data-testid": `ticket-row-${t.ticket_number}` })}
          meta={list.meta}
          onPage={list.setPage}
          emptyTitle={{ en: "No tickets here", bn: "এখানে কোনো টিকিট নেই" }}
          emptyBody={{ en: "Messages from the contact form and customers appear here.", bn: "যোগাযোগ ফর্ম ও কাস্টমারের বার্তা এখানে আসবে।" }}
        />
      )}

      <TicketDrawer
        ticket={open}
        team={team}
        canReply={canReply}
        onClose={() => setOpen(null)}
        onChanged={(t, message) => {
          merge(t);
          list.reload();
          if (message) flash(message);
        }}
        onError={(e) => toast.error(e)}
      />
    </div>
  );
}

function TicketDrawer({
  ticket,
  team,
  canReply,
  onClose,
  onChanged,
  onError,
}: {
  ticket: AdminTicket | null;
  team: { id: number; name: string }[];
  canReply: boolean;
  onClose: () => void;
  onChanged: (ticket: AdminTicket, message?: string) => void;
  onError: (e: unknown) => void;
}) {
  const language = useAdminLanguage();
  const bn = language === "bn";
  const [detail, setDetail] = useState<AdminTicket | null>(null);
  const [loading, setLoading] = useState(false);
  const [mode, setMode] = useState<"public" | "internal">("public");
  const [body, setBody] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [box, setBox] = useState<{ images: { url: string }[]; index: number } | null>(null);
  const end = useRef<HTMLDivElement>(null);

  const id = ticket?.id;
  useEffect(() => {
    setDetail(null);
    setBody("");
    setProblem(null);
    setMode("public");
    if (!id) return;
    const controller = new AbortController();
    setLoading(true);
    adminSupport
      .get(id, controller.signal)
      .then(setDetail)
      .catch((e) => !controller.signal.aborted && onError(e))
      .finally(() => !controller.signal.aborted && setLoading(false));
    return () => controller.abort();
    // reload only when another ticket opens
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  useEffect(() => {
    end.current?.scrollIntoView?.({ block: "end" });
  }, [detail?.messages?.length]);

  const shown = detail ?? ticket;
  const closed = shown?.status === "closed";

  const send = async () => {
    if (!shown) return;
    if (body.trim().length < 1) return setProblem(bn ? "বার্তা লিখুন।" : "Write a message first.");
    setProblem(null);
    setBusy(true);
    try {
      const updated = mode === "public" ? await adminSupport.reply(shown.id, body) : await adminSupport.note(shown.id, body);
      setDetail(updated);
      setBody("");
      onChanged(updated, mode === "public" ? (bn ? "উত্তর পাঠানো হয়েছে।" : "Reply sent.") : bn ? "নোট সংরক্ষিত হয়েছে।" : "Note saved.");
    } catch (e) {
      const kind = classifySupportError(e);
      const known = supportFailureText(kind, language);
      if (known) {
        setProblem(kind === "ticket_closed" ? (bn ? "টিকিট বন্ধ। উত্তর দিতে আগে অবস্থা বদলান।" : "The ticket is closed. Change its status before replying.") : known);
      } else onError(e);
    } finally {
      setBusy(false);
    }
  };

  const change = async (changes: { assigned_to?: number | null; status?: TicketStatus; priority?: TicketPriority }) => {
    if (!shown) return;
    setBusy(true);
    try {
      const updated = await adminSupport.update(shown.id, changes);
      setDetail((d) => (d ? { ...d, ...updated, messages: d.messages } : updated));
      onChanged({ ...updated, messages: undefined }, bn ? "টিকিট হালনাগাদ হয়েছে।" : "Ticket updated.");
    } catch (e) {
      onError(e);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Drawer open={!!ticket} title={shown ? shown.ticket_number : ""} subtitle={shown?.subject} onClose={onClose} width="max-w-2xl">
      {shown && (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className={labelClass} htmlFor="t-status">{bn ? "অবস্থা" : "Status"}</label>
              <select id="t-status" value={shown.status} disabled={!canReply || busy} onChange={(e) => void change({ status: e.target.value as TicketStatus })} className={inputClass}>
                {TICKET_STATUSES.map((s) => <option key={s} value={s}>{pick(TICKET_STATUS_LABEL[s], language)}</option>)}
              </select>
            </div>
            <div>
              <label className={labelClass} htmlFor="t-priority">{bn ? "অগ্রাধিকার" : "Priority"}</label>
              <select id="t-priority" value={shown.priority} disabled={!canReply || busy} onChange={(e) => void change({ priority: e.target.value as TicketPriority })} className={inputClass}>
                {TICKET_PRIORITIES.map((p) => <option key={p} value={p}>{pick(PRIORITY_LABEL[p], language)}</option>)}
              </select>
            </div>
            <div>
              <label className={labelClass} htmlFor="t-assignee">{bn ? "দায়িত্বে" : "Assigned to"}</label>
              <select id="t-assignee" value={shown.assigned_to?.id ?? ""} disabled={!canReply || busy} onChange={(e) => void change({ assigned_to: e.target.value ? Number(e.target.value) : null })} className={inputClass}>
                <option value="">{bn ? "কেউ নয়" : "Unassigned"}</option>
                {shown.assigned_to && !team.some((m) => m.id === shown.assigned_to!.id) && <option value={shown.assigned_to.id}>{shown.assigned_to.name}</option>}
                {team.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
              </select>
            </div>
          </div>

          <div className="bg-slate-50 dark:bg-slate-950 rounded-xl p-3 text-[11px] grid grid-cols-2 gap-2">
            <div>
              <span className="text-slate-400 uppercase font-bold block">{bn ? "কাস্টমার" : "Customer"}</span>
              <span className="font-semibold text-slate-800 dark:text-slate-200">{shown.customer.name}</span> <span className="font-mono">{shown.customer.phone}</span>
              {shown.customer.is_guest && <span className="text-slate-400"> ({bn ? "গেস্ট" : "guest"})</span>}
            </div>
            <div>
              <span className="text-slate-400 uppercase font-bold block">{bn ? "বিষয় ও অর্ডার" : "Category and order"}</span>
              <span className="font-semibold text-slate-800 dark:text-slate-200">{pick(shown.category, language)}</span>
              {shown.order && (
                <>
                  {" · "}
                  <Link href={`/admin/orders/${shown.order.id}`} className="inline-flex items-center gap-0.5 font-mono font-semibold text-emerald-600 hover:underline" data-testid="order-link">
                    #{shown.order.order_number} <ExternalLink className="w-3 h-3" />
                  </Link>
                </>
              )}
            </div>
          </div>

          <ol className="space-y-3" data-testid="conversation" aria-busy={loading}>
            {loading && !detail && <li className="h-24 rounded-xl bg-slate-100 dark:bg-slate-800 animate-pulse" />}
            {(detail?.messages ?? []).map((m) => {
              const kind = messageKind(m);
              const style =
                kind === "customer"
                  ? "bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 mr-10"
                  : kind === "staff"
                    ? "bg-emerald-600 text-white ml-10"
                    : "bg-amber-50 dark:bg-amber-950/30 border border-dashed border-amber-400 dark:border-amber-700 text-amber-900 dark:text-amber-200 ml-10";
              return (
                <li key={m.id} className={`rounded-2xl px-4 py-3 space-y-1 ${style}`} data-testid={`msg-${kind}`}>
                  <p className={`text-[10px] font-bold flex items-center gap-1 ${kind === "staff" ? "text-emerald-100" : "text-slate-400"}`}>
                    {kind === "internal" && <Lock className="w-3 h-3" />}
                    {kind === "internal" ? (bn ? "অভ্যন্তরীণ নোট" : "Internal note") : kind === "staff" ? (bn ? "স্টাফ উত্তর" : "Staff reply") : bn ? "কাস্টমার" : "Customer"} · {m.author_name ?? "-"} · {formatWhen(m.created_at)}
                  </p>
                  <p className="whitespace-pre-line leading-relaxed">{m.body}</p>
                  {m.attachments.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {m.attachments.map((a, i) => (
                        <button key={a.url} type="button" onClick={() => setBox({ images: m.attachments, index: i })} className="w-14 h-14 rounded-lg overflow-hidden border border-slate-200 dark:border-slate-700" aria-label={bn ? "সংযুক্তি দেখুন" : "View attachment"}>
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={a.thumbnail_url ?? a.url} alt="" className="w-full h-full object-cover" />
                        </button>
                      ))}
                      <Paperclip className="w-3 h-3 self-end opacity-60" />
                    </div>
                  )}
                </li>
              );
            })}
            <div ref={end} />
          </ol>

          {canReply ? (
            <div className="space-y-2 border-t border-slate-100 dark:border-slate-800 pt-3" data-testid="reply-box">
              <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 overflow-hidden text-[11px] font-bold" role="group" aria-label={bn ? "বার্তার ধরন" : "Message type"}>
                {(["public", "internal"] as const).map((m) => (
                  <button key={m} type="button" aria-pressed={mode === m} onClick={() => setMode(m)} className={`px-3 py-1.5 ${mode === m ? (m === "public" ? "bg-emerald-600 text-white" : "bg-amber-500 text-white") : "text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"}`} data-testid={`mode-${m}`}>
                    {m === "public" ? (bn ? "কাস্টমারকে উত্তর" : "Reply to customer") : bn ? "অভ্যন্তরীণ নোট" : "Internal note"}
                  </button>
                ))}
              </div>
              <textarea rows={4} value={body} onChange={(e) => setBody(e.target.value)} aria-label={bn ? "বার্তা" : "Message"} disabled={mode === "public" && closed} placeholder={mode === "public" ? (bn ? "কাস্টমারকে এসএমএসে জানানো হবে।" : "The customer is notified by SMS.") : bn ? "শুধু স্টাফ দেখতে পাবে।" : "Only staff can see this."} className={inputClass} />
              {mode === "public" && closed && <p className="text-amber-700 dark:text-amber-300">{bn ? "টিকিট বন্ধ। উত্তর দিতে আগে অবস্থা বদলান।" : "This ticket is closed. Change its status to reply."}</p>}
              {problem && <p className="text-rose-600 dark:text-rose-400" role="alert" data-testid="reply-problem">{problem}</p>}
              <div className="flex justify-end">
                <button type="button" disabled={busy || (mode === "public" && closed)} onClick={() => void send()} className={primaryButton} data-testid="send">
                  {busy ? (bn ? "অপেক্ষা করুন..." : "Working...") : mode === "public" ? (bn ? "উত্তর পাঠান" : "Send reply") : bn ? "নোট সংরক্ষণ" : "Save note"}
                </button>
              </div>
            </div>
          ) : (
            <p className="text-slate-500 dark:text-slate-400">{bn ? "উত্তর দিতে support.reply অনুমতি লাগবে।" : "You need the support.reply permission to answer tickets."}</p>
          )}
          {box && <Lightbox images={box.images} index={box.index} onIndex={(index) => setBox({ ...box, index })} onClose={() => setBox(null)} />}
        </>
      )}
    </Drawer>
  );
}
