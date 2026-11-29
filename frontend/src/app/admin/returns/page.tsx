"use client";

import React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ErrorState } from "@/components/common/ErrorState";
import { DataTable, type Column } from "@/components/admin/DataTable";
import { FilterBar } from "@/components/admin/FilterBar";
import { Tabs } from "@/components/admin/Tabs";
import { NoPermission, PageHeading, usePagedList } from "@/components/admin/ui";
import { ReturnStatusPill } from "@/components/orders/ReturnStatusPill";
import { useLocale } from "@/context/LocaleContext";
import { useStaff } from "@/context/StaffContext";
import { formatDate } from "@/lib/formatters";
import { adminReturns, formatMoney, localPhone, refundMethodLabel, type AdminReturnRow } from "@/lib/api";

const TABS = [
  { id: "all", label: { en: "All", bn: "সব" } },
  { id: "requested", label: { en: "Requested", bn: "অনুরোধ" } },
  { id: "approved", label: { en: "Approved", bn: "অনুমোদিত" } },
  { id: "received", label: { en: "Received", bn: "পাওয়া গেছে" } },
  { id: "refunded", label: { en: "Refunded", bn: "রিফান্ড হয়েছে" } },
  { id: "rejected", label: { en: "Rejected", bn: "প্রত্যাখ্যাত" } },
  { id: "cancelled", label: { en: "Cancelled", bn: "বাতিল" } },
];

export default function AdminReturnsPage() {
  const { can } = useStaff();
  const { language } = useLocale();
  const router = useRouter();
  const bn = language === "bn";
  const lang = bn ? "bn" : "en";
  const [status, setStatus] = React.useState("all");
  const enabled = can("returns.view");

  const list = usePagedList(
    (page, signal, { sort, filters }) =>
      adminReturns.list({ status: status === "all" ? undefined : status, q: filters.q, dateFrom: filters.date_from, dateTo: filters.date_to, sort, page, perPage: 20 }, signal),
    status,
    enabled,
    { initialSort: "" },
  );

  if (!enabled) return <NoPermission what="view returns" />;

  const columns: Column<AdminReturnRow>[] = [
    {
      key: "return",
      header: { en: "Return", bn: "রিটার্ন" },
      cell: (r) => (
        <div>
          <Link href={`/admin/returns/${r.id}`} onClick={(e) => e.stopPropagation()} className="font-mono font-black text-slate-900 dark:text-white hover:text-emerald-600 dark:hover:text-emerald-400">{r.return_number}</Link>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">{r.item_count} {bn ? "পণ্য" : r.item_count === 1 ? "item" : "items"}</p>
        </div>
      ),
    },
    {
      key: "order",
      header: { en: "Order", bn: "অর্ডার" },
      cell: (r) => (
        <Link href={`/admin/orders/${r.order.id}`} onClick={(e) => e.stopPropagation()} className="font-mono font-bold text-emerald-600 dark:text-emerald-400 hover:underline">#{r.order.order_number}</Link>
      ),
    },
    { key: "customer", header: { en: "Customer", bn: "কাস্টমার" }, cell: (r) => <span className="font-mono">{localPhone(r.customer_phone)}</span> },
    { key: "status", header: { en: "Status", bn: "অবস্থা" }, cell: (r) => <ReturnStatusPill status={r.status} /> },
    { key: "method", header: { en: "Refund via", bn: "রিফান্ড মাধ্যম" }, cell: (r) => <span>{r.refund_method ? refundMethodLabel(r.refund_method, lang) : "-"}</span> },
    { key: "requested", header: { en: "Requested", bn: "তারিখ" }, cell: (r) => <span className="whitespace-nowrap text-slate-500 dark:text-slate-400">{formatDate(r.created_at, lang)}</span> },
    { key: "total", header: { en: "Refund", bn: "রিফান্ড" }, align: "right", cell: (r) => <span className="font-mono font-black text-emerald-600 dark:text-emerald-400 whitespace-nowrap">{formatMoney(r.refund_total, lang)}</span> },
  ];

  return (
    <div className="space-y-5 max-w-7xl mx-auto">
      <PageHeading
        eyebrow={bn ? "বিক্রয়" : "Sales"}
        title={bn ? "রিটার্ন" : "Returns"}
        subtitle={bn ? "অনুরোধ অনুমোদন করুন, পণ্য গ্রহণ করুন এবং রিফান্ড রেকর্ড করুন।" : "Approve requests, receive the items and record the refund."}
      />
      <Tabs tabs={TABS} value={status} onChange={setStatus} label={{ en: "Return status", bn: "রিটার্নের অবস্থা" }} />
      <FilterBar
        values={list.filters}
        onChange={list.setFilters}
        search={{ placeholder: { en: "Return #, order # or phone...", bn: "রিটার্ন নং, অর্ডার নং বা ফোন..." } }}
        dateRange={{ fromKey: "date_from", toKey: "date_to", label: { en: "Requested", bn: "তারিখ" } }}
      />
      {list.error ? (
        <ErrorState error={list.error} onRetry={list.reload} />
      ) : (
        <div data-testid="admin-returns-list">
          <DataTable
            columns={columns}
            rows={list.items}
            rowKey={(r) => r.id}
            loading={list.loading}
            meta={list.meta}
            onPage={list.setPage}
            onRowClick={(r) => router.push(`/admin/returns/${r.id}`)}
            caption={{ en: "Returns", bn: "রিটার্ন" }}
            emptyTitle={{ en: "No returns found", bn: "কোনো রিটার্ন পাওয়া যায়নি" }}
            emptyBody={{ en: "Try another status tab or clear the filters.", bn: "অন্য ট্যাব দেখুন বা ফিল্টার মুছুন।" }}
          />
        </div>
      )}
    </div>
  );
}
