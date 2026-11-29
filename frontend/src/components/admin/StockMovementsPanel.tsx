"use client";

/** The stock ledger across every variant (GET /admin/stock-movements): filters by type, SKU, date range and staff; sortable. */

import React, { useEffect, useState } from "react";
import { ErrorState } from "@/components/common/ErrorState";
import { useStaff } from "@/context/StaffContext";
import { adminStaff, inventoryTools, STOCK_MOVEMENT_TYPES, type GlobalStockMovement, type StaffMember, type StockMovementType } from "@/lib/api";
import { DataTable, type Column } from "./DataTable";
import { FilterBar } from "./FilterBar";
import { usePagedList } from "./ui";
import { useAdminLanguage } from "./i18n";

export const MOVEMENT_LABEL: Record<StockMovementType, { en: string; bn: string }> = {
  opening: { en: "Opening stock", bn: "ওপেনিং স্টক" },
  purchase: { en: "Purchase received", bn: "ক্রয় গ্রহণ" },
  reserve: { en: "Reserved for order", bn: "অর্ডারের জন্য রিজার্ভ" },
  release: { en: "Reservation released", bn: "রিজার্ভ ছাড়া হয়েছে" },
  sale: { en: "Sold", bn: "বিক্রি" },
  return: { en: "Customer return", bn: "কাস্টমার রিটার্ন" },
  damage: { en: "Damaged", bn: "নষ্ট" },
  adjustment: { en: "Manual adjustment", bn: "ম্যানুয়াল সমন্বয়" },
};

const formatWhen = (iso: string): string => new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Dhaka" }).format(new Date(iso));

export function StockMovementsPanel() {
  const language = useAdminLanguage();
  const bn = language === "bn";
  const { can } = useStaff();
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const list = usePagedList(
    (page, signal, { sort, filters }) => inventoryTools.movements({ type: filters.type, sku: filters.sku, staffId: filters.staff_id, dateFrom: filters.date_from, dateTo: filters.date_to, sort, page, perPage: 25 }),
    "",
    true,
    { initialSort: "-created_at" },
  );

  // The staff filter needs staff.view; without it the filter is simply not offered.
  useEffect(() => {
    if (can("staff.view")) adminStaff.list({ perPage: 100 }).then((r) => setStaff(r.items)).catch(() => {});
  }, [can]);

  const columns: Column<GlobalStockMovement>[] = [
    { key: "when", header: { en: "When", bn: "কখন" }, sortKey: "created_at", cell: (m) => <span className="whitespace-nowrap text-slate-500 dark:text-slate-400">{formatWhen(m.created_at)}</span> },
    {
      key: "sku",
      header: "SKU",
      cell: (m) => (
        <div>
          <p className="font-mono font-bold text-slate-900 dark:text-white">{m.sku ?? `#${m.variant_id}`}</p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">{(bn ? m.product_name_bn : m.product_name_en) ?? m.product_name_en}{m.variant_label_en ? ` · ${bn ? (m.variant_label_bn ?? m.variant_label_en) : m.variant_label_en}` : ""}</p>
        </div>
      ),
    },
    { key: "type", header: { en: "Type", bn: "ধরন" }, sortKey: "type", cell: (m) => MOVEMENT_LABEL[m.type]?.[language] ?? m.type },
    {
      key: "delta",
      header: { en: "Change", bn: "পরিবর্তন" },
      sortKey: "on_hand_delta",
      align: "right",
      cell: (m) => {
        const delta = m.on_hand_delta !== 0 ? m.on_hand_delta : m.reserved_delta;
        return (
          <span className={`font-mono font-bold ${delta > 0 ? "text-emerald-600 dark:text-emerald-400" : "text-amber-600"}`}>
            {delta > 0 ? `+${delta}` : delta} <span className="text-[10px] font-normal text-slate-400">{m.on_hand_delta !== 0 ? (bn ? "ইউনিট" : "units") : bn ? "রিজার্ভ" : "reserved"}</span>
          </span>
        );
      },
    },
    { key: "after", header: { en: "On hand after", bn: "পরে হাতে" }, align: "right", cell: (m) => <span className="font-mono">{m.on_hand_after}</span> },
    { key: "note", header: { en: "Note / reference", bn: "নোট / রেফারেন্স" }, cell: (m) => <span className="text-slate-600 dark:text-slate-400">{m.note ?? (m.reference_type ? `${m.reference_type} ${m.reference_id ?? ""}` : "-")}</span> },
    { key: "staff", header: { en: "Staff", bn: "স্টাফ" }, cell: (m) => <span>{m.staff_name ?? (m.staff_id !== null ? `#${m.staff_id}` : (bn ? "সিস্টেম" : "System"))}</span> },
  ];

  return (
    <div className="space-y-4" data-testid="stock-movements">
      <FilterBar
        values={list.filters}
        onChange={list.setFilters}
        search={{ key: "sku", placeholder: { en: "SKU or product name...", bn: "এসকেইউ বা প্রোডাক্ট..." } }}
        selects={[
          { key: "type", label: { en: "Type", bn: "ধরন" }, options: STOCK_MOVEMENT_TYPES.map((t) => ({ value: t, label: MOVEMENT_LABEL[t] })) },
          ...(staff.length ? [{ key: "staff_id", label: { en: "Staff", bn: "স্টাফ" }, options: staff.map((s) => ({ value: String(s.id), label: s.name })) }] : []),
        ]}
        dateRange={{ fromKey: "date_from", toKey: "date_to", label: { en: "Date", bn: "তারিখ" } }}
      />
      {list.error ? (
        <ErrorState error={list.error} onRetry={list.reload} />
      ) : (
        <DataTable
          columns={columns}
          rows={list.items}
          rowKey={(m) => m.id}
          loading={list.loading}
          sort={list.sort}
          onSortChange={list.setSort}
          meta={list.meta}
          onPage={list.setPage}
          caption={{ en: "Stock movements", bn: "স্টক মুভমেন্ট" }}
          emptyTitle={{ en: "No stock movements match these filters", bn: "ফিল্টারের সাথে কোনো স্টক মুভমেন্ট মেলেনি" }}
        />
      )}
    </div>
  );
}
