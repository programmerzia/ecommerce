"use client";

import React from "react";
import Link from "next/link";
import { ErrorState } from "@/components/common/ErrorState";
import { DataTable, type Column } from "@/components/admin/DataTable";
import { FilterBar } from "@/components/admin/FilterBar";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { NoPermission, PageHeading, usePagedList } from "@/components/admin/ui";
import { useLocale } from "@/context/LocaleContext";
import { useStaff } from "@/context/StaffContext";
import { formatDate } from "@/lib/formatters";
import { MANUAL_REFUND_METHODS, adminRefunds, formatMoney, localPhone, refundMethodLabel, type AdminRefundRow } from "@/lib/api";

export default function AdminRefundsPage() {
  const { can } = useStaff();
  const { language } = useLocale();
  const bn = language === "bn";
  const lang = bn ? "bn" : "en";
  const enabled = can("payments.view");

  const list = usePagedList(
    (page, signal, { filters }) => adminRefunds.list({ status: filters.status, method: filters.method, q: filters.q, dateFrom: filters.date_from, dateTo: filters.date_to, page, perPage: 20 }, signal),
    "refunds",
    enabled,
  );

  if (!enabled) return <NoPermission what="view refunds" />;

  const columns: Column<AdminRefundRow>[] = [
    {
      key: "order",
      header: { en: "Order", bn: "অর্ডার" },
      cell: (r) => (
        <div>
          <Link href={`/admin/orders/${r.order.id}`} className="font-mono font-black text-slate-900 dark:text-white hover:text-emerald-600 dark:hover:text-emerald-400">#{r.order.order_number}</Link>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">{r.order.customer_name} · <span className="font-mono">{localPhone(r.order.customer_phone)}</span></p>
        </div>
      ),
    },
    {
      key: "return",
      header: { en: "Return", bn: "রিটার্ন" },
      cell: (r) => (r.return_id ? <Link href={`/admin/returns/${r.return_id}`} className="text-emerald-600 dark:text-emerald-400 font-bold hover:underline">{bn ? "রিটার্ন দেখুন" : "View return"}</Link> : <span className="text-slate-400">{bn ? "সরাসরি রিফান্ড" : "Direct refund"}</span>),
    },
    { key: "method", header: { en: "Method", bn: "মাধ্যম" }, cell: (r) => <span>{refundMethodLabel(r.method, lang)}{r.reference ? <span className="block font-mono text-[11px] text-slate-500">{r.reference}</span> : null}</span> },
    { key: "status", header: { en: "Status", bn: "অবস্থা" }, cell: (r) => <StatusBadge status={r.status} /> },
    { key: "by", header: { en: "Recorded by", bn: "রেকর্ড করেছেন" }, cell: (r) => <span>{r.staff_name ?? "-"}</span> },
    { key: "date", header: { en: "Date", bn: "তারিখ" }, cell: (r) => <span className="whitespace-nowrap text-slate-500 dark:text-slate-400">{formatDate(r.created_at, lang)}</span> },
    { key: "amount", header: { en: "Amount", bn: "পরিমাণ" }, align: "right", cell: (r) => <span className="font-mono font-black text-emerald-600 dark:text-emerald-400 whitespace-nowrap">{formatMoney(r.amount, lang)}</span> },
  ];

  return (
    <div className="space-y-5 max-w-7xl mx-auto">
      <PageHeading eyebrow={bn ? "বিক্রয়" : "Sales"} title={bn ? "রিফান্ড" : "Refunds"} subtitle={bn ? "রেকর্ড করা সব রিফান্ড।" : "Every refund recorded against a payment."} />
      <FilterBar
        values={list.filters}
        onChange={list.setFilters}
        search={{ placeholder: { en: "Order # or phone...", bn: "অর্ডার নং বা ফোন..." } }}
        selects={[
          {
            key: "status",
            label: { en: "Status", bn: "অবস্থা" },
            options: [
              { value: "pending", label: { en: "Pending", bn: "অপেক্ষমাণ" } },
              { value: "completed", label: { en: "Completed", bn: "সম্পন্ন" } },
              { value: "failed", label: { en: "Failed", bn: "ব্যর্থ" } },
            ],
          },
          { key: "method", label: { en: "Method", bn: "মাধ্যম" }, options: [...MANUAL_REFUND_METHODS, "original" as const].map((m) => ({ value: m, label: refundMethodLabel(m, lang) })) },
        ]}
        dateRange={{ fromKey: "date_from", toKey: "date_to", label: { en: "Created", bn: "তারিখ" } }}
      />
      {list.error ? (
        <ErrorState error={list.error} onRetry={list.reload} />
      ) : (
        <div data-testid="admin-refunds-list">
          <DataTable
            columns={columns}
            rows={list.items}
            rowKey={(r) => r.id}
            loading={list.loading}
            meta={list.meta}
            onPage={list.setPage}
            caption={{ en: "Refunds", bn: "রিফান্ড" }}
            emptyTitle={{ en: "No refunds found", bn: "কোনো রিফান্ড পাওয়া যায়নি" }}
            emptyBody={{ en: "Refunds appear here once staff record them.", bn: "স্টাফ রেকর্ড করলে রিফান্ড এখানে দেখা যাবে।" }}
          />
        </div>
      )}
    </div>
  );
}
