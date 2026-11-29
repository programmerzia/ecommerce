"use client";

import React, { useMemo, useState } from "react";
import { ErrorState } from "@/components/common/ErrorState";
import { useStaff } from "@/context/StaffContext";
import { useLocale } from "@/context/LocaleContext";
import { AUDIT_ACTIONS, adminSystem, describeAuditValue, diffValues, filterAuditPage, shortType, type AuditLogEntry } from "@/lib/api";
import { NoPermission, PageHeading, usePagedList } from "@/components/admin/ui";
import { DataTable, type Column } from "@/components/admin/DataTable";
import { FilterBar } from "@/components/admin/FilterBar";
import { Drawer } from "@/components/admin/Drawer";

const when = (iso: string) =>
  new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", second: "2-digit", timeZone: "Asia/Dhaka" }).format(new Date(iso));

export default function AdminAuditLogPage() {
  const { can } = useStaff();
  const { language } = useLocale();
  const bn = language === "bn";
  const canView = can("audit-logs.view");
  const [open, setOpen] = useState<AuditLogEntry | null>(null);
  const [showUnchanged, setShowUnchanged] = useState(false);

  // `action` is filtered by the API. The text box (actor, subject, request id) and the dates narrow the loaded page on this side
  // until the API takes them (docs/API_CONTRACT.md lists only `action` today).
  const list = usePagedList((page, signal, { filters }) => adminSystem.auditLogs({ action: filters.action, page }, signal), "", canView);
  const rows = useMemo(() => {
    const q = (list.filters.q ?? "").trim().toLowerCase();
    const narrowed = filterAuditPage(list.items, { from: list.filters.from, to: list.filters.to });
    return q
      ? narrowed.filter((e) => `${shortType(e.actor_type)} ${e.actor_id ?? ""} ${shortType(e.subject_type)} ${e.subject_id ?? ""} ${e.request_id ?? ""} ${e.ip ?? ""} ${e.action}`.toLowerCase().includes(q))
      : narrowed;
  }, [list.items, list.filters]);

  if (!canView) return <NoPermission what="view the audit log" />;

  const columns: Column<AuditLogEntry>[] = [
    { key: "when", header: { en: "When (Dhaka)", bn: "কখন (ঢাকা)" }, cell: (e) => <span className="whitespace-nowrap">{when(e.created_at)}</span> },
    { key: "action", header: { en: "Action", bn: "কাজ" }, cell: (e) => <span className="font-mono font-bold text-[11px] text-slate-900 dark:text-white">{e.action}</span> },
    { key: "actor", header: { en: "Who", bn: "কে" }, cell: (e) => (e.actor_type ? `${shortType(e.actor_type)} #${e.actor_id}` : bn ? "সিস্টেম" : "System") },
    { key: "subject", header: { en: "On", bn: "কিসের উপর" }, cell: (e) => (e.subject_type ? `${shortType(e.subject_type)} #${e.subject_id}` : "-") },
    { key: "ip", header: "IP", cell: (e) => <span className="font-mono text-[11px] text-slate-500">{e.ip ?? "-"}</span> },
  ];

  const diff = open ? diffValues(open.old_values, open.new_values) : [];
  const shown = showUnchanged ? diff : diff.filter((d) => d.kind !== "same");

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      <PageHeading eyebrow={bn ? "সিস্টেম" : "System"} title={bn ? "অডিট লগ" : "Audit log"} subtitle={bn ? "কে কী বদলেছে, নতুন থেকে পুরনো। সারিতে ক্লিক করলে আগের ও পরের মান দেখা যাবে।" : "Who changed what, newest first. Click a row to see the values before and after."} />

      <FilterBar
        values={list.filters}
        onChange={list.setFilters}
        search={{ placeholder: { en: "Actor, subject, IP or request id (this page)", bn: "কে, কিসের উপর, আইপি বা রিকোয়েস্ট আইডি (এই পাতা)" } }}
        selects={[{ key: "action", label: { en: "Action", bn: "কাজ" }, options: AUDIT_ACTIONS.map((a) => ({ value: a, label: a })) }]}
        dateRange={{ fromKey: "from", toKey: "to", label: { en: "Date (this page)", bn: "তারিখ (এই পাতা)" } }}
      />

      {list.error ? (
        <ErrorState error={list.error} onRetry={list.reload} />
      ) : (
        <DataTable
          columns={columns}
          rows={rows}
          rowKey={(e) => e.id}
          loading={list.loading}
          meta={list.meta}
          onPage={list.setPage}
          onRowClick={setOpen}
          caption="Audit log"
          emptyTitle={{ en: "No entries match", bn: "কোনো এন্ট্রি মেলেনি" }}
        />
      )}

      <Drawer open={open !== null} onClose={() => setOpen(null)} title={open?.action ?? ""} subtitle={open ? when(open.created_at) : undefined} width="max-w-2xl">
        {open && (
          <>
            <dl className="grid grid-cols-2 gap-x-4 gap-y-2">
              <Meta label={bn ? "কে" : "Actor"} value={open.actor_type ? `${shortType(open.actor_type)} #${open.actor_id}` : "System"} />
              <Meta label={bn ? "কিসের উপর" : "Subject"} value={open.subject_type ? `${shortType(open.subject_type)} #${open.subject_id}` : "-"} />
              <Meta label="IP" value={open.ip ?? "-"} mono />
              <Meta label="Request id" value={open.request_id ?? "-"} mono />
              <div className="col-span-2">
                <Meta label="User agent" value={open.user_agent ?? "-"} />
              </div>
            </dl>

            <div className="flex items-center justify-between pt-2">
              <h3 className="font-bold text-slate-900 dark:text-white">{bn ? "পরিবর্তন" : "Changes"}</h3>
              {diff.some((d) => d.kind === "same") && (
                <label className="flex items-center gap-1.5 text-[11px] text-slate-500">
                  <input type="checkbox" checked={showUnchanged} onChange={(e) => setShowUnchanged(e.target.checked)} className="accent-emerald-600" />
                  {bn ? "অপরিবর্তিত মানও দেখান" : "Show unchanged fields"}
                </label>
              )}
            </div>
            {shown.length === 0 ? (
              <p className="text-slate-400">{diff.length === 0 ? (bn ? "এই কাজে কোনো মান সংরক্ষিত নেই।" : "No values were recorded for this action.") : bn ? "কোনো মান বদলায়নি।" : "No field changed."}</p>
            ) : (
              <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden" data-testid="audit-diff">
                <table className="w-full text-[11px]">
                  <thead className="bg-slate-50 dark:bg-slate-950 text-slate-500 uppercase text-[10px]">
                    <tr>
                      <th className="px-3 py-2 text-left">{bn ? "ফিল্ড" : "Field"}</th>
                      <th className="px-3 py-2 text-left">{bn ? "আগে" : "Before"}</th>
                      <th className="px-3 py-2 text-left">{bn ? "পরে" : "After"}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {shown.map((d) => (
                      <tr key={d.field}>
                        <td className="px-3 py-2 font-mono font-bold text-slate-700 dark:text-slate-300 align-top">{d.field}</td>
                        <td className={`px-3 py-2 font-mono break-all align-top ${d.kind === "changed" || d.kind === "removed" ? "bg-red-50 dark:bg-red-950/30 text-red-800 dark:text-red-300" : "text-slate-400"}`}>{d.kind === "added" ? "—" : describeAuditValue(d.before)}</td>
                        <td className={`px-3 py-2 font-mono break-all align-top ${d.kind === "changed" || d.kind === "added" ? "bg-emerald-50 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-300" : "text-slate-400"}`}>{d.kind === "removed" ? "—" : describeAuditValue(d.after)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}
      </Drawer>
    </div>
  );
}

function Meta({ label, value, mono = false }: { label: string; value: string; mono?: boolean }) {
  return (
    <div>
      <dt className="text-[10px] uppercase font-bold text-slate-400 dark:text-slate-500">{label}</dt>
      <dd className={`text-slate-800 dark:text-slate-200 break-all ${mono ? "font-mono" : ""}`}>{value}</dd>
    </div>
  );
}
