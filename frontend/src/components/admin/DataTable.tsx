"use client";

/**
 * DataTable: the one table every admin list uses.
 *
 * - `columns`: `{ key, header: Bi, cell(row), sortKey?, align?, width?, className? }`. A column with `sortKey` is clickable.
 * - Sorting is the server's: the table only shows `sort` ("name" / "-name" / "") and calls `onSortChange(next)`.
 *   Feed `sort` and `onSortChange` from `usePagedList` (ui.tsx).
 * - `loading` shows skeleton rows when there is nothing yet and dims the rows while a reload runs.
 * - Empty: `emptyTitle` / `emptyBody` / `emptyAction`, or a full `empty` node.
 * - `onRowClick(row)` makes rows clickable (keyboard: Enter / Space). Put buttons and links inside cells; their clicks do not bubble to the row.
 * - Selection: `selectable` + `selected` (row keys) + `onSelectionChange`. A bulk bar appears while something is selected and renders
 *   `bulkActions(selectedRows, clear)` (rows are those of the current page).
 * - `meta` + `onPage` add the pager. On narrow screens the table scrolls sideways and the first column (and the checkbox) stays pinned.
 *
 * Pure rules (sort cycling, select-all) live in table-logic.ts.
 */

import React from "react";
import { ArrowDown, ArrowUp, ChevronsUpDown } from "lucide-react";
import type { PaginationMeta } from "@/lib/api/client";
import { EmptyState } from "./EmptyState";
import { Pager } from "./ui";
import { tr, useAdminLanguage, type Bi } from "./i18n";
import { nextSort, selectionState, sortDirection, toggleAll, toggleKey, type RowKey } from "./table-logic";

export interface Column<T> {
  key: string;
  header: Bi;
  cell: (row: T, index: number) => React.ReactNode;
  /** The API's sort field. Makes the header clickable. */
  sortKey?: string;
  align?: "left" | "right" | "center";
  /** Any CSS width, e.g. "120px". */
  width?: string;
  className?: string;
}

export interface DataTableProps<T> {
  columns: Column<T>[];
  rows: T[];
  rowKey: (row: T) => RowKey;
  loading?: boolean;
  skeletonRows?: number;
  emptyTitle?: Bi;
  emptyBody?: Bi;
  emptyAction?: React.ReactNode;
  empty?: React.ReactNode;
  onRowClick?: (row: T) => void;
  sort?: string;
  onSortChange?: (sort: string) => void;
  selectable?: boolean;
  selected?: RowKey[];
  onSelectionChange?: (keys: RowKey[]) => void;
  bulkActions?: (selectedRows: T[], clear: () => void) => React.ReactNode;
  meta?: PaginationMeta | null;
  onPage?: (page: number) => void;
  /** Accessible table name. */
  caption?: Bi;
  /** Extra attributes for a row, e.g. data-testid. */
  rowProps?: (row: T) => React.HTMLAttributes<HTMLTableRowElement> & Record<string, unknown>;
}

const ALIGN = { left: "text-left", right: "text-right", center: "text-center" } as const;

export function DataTable<T>({
  columns,
  rows,
  rowKey,
  loading = false,
  skeletonRows = 6,
  emptyTitle = { en: "Nothing to show", bn: "দেখানোর কিছু নেই" },
  emptyBody,
  emptyAction,
  empty,
  onRowClick,
  sort = "",
  onSortChange,
  selectable = false,
  selected = [],
  onSelectionChange,
  bulkActions,
  meta = null,
  onPage,
  caption,
  rowProps,
}: DataTableProps<T>) {
  const language = useAdminLanguage();
  const pageKeys = rows.map(rowKey);
  const state = selectionState(selected, pageKeys);
  const selectedRows = rows.filter((r) => selected.includes(rowKey(r)));
  const showSkeleton = loading && rows.length === 0;
  const colCount = columns.length + (selectable ? 1 : 0);
  // The first column is pinned; when there is a checkbox column it sits right after it (2.75rem wide).
  const pinOffset = selectable ? "left-11" : "left-0";

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-subtle overflow-hidden transition-colors">
      {selectable && selected.length > 0 && (
        <div className="flex flex-wrap items-center gap-3 px-4 py-2.5 bg-emerald-50 dark:bg-emerald-950/40 border-b border-emerald-200 dark:border-emerald-900 text-xs" data-testid="bulk-bar">
          <span className="font-bold text-emerald-800 dark:text-emerald-300">
            {selected.length} {language === "bn" ? "টি নির্বাচিত" : "selected"}
          </span>
          {bulkActions?.(selectedRows, () => onSelectionChange?.([]))}
          <button type="button" onClick={() => onSelectionChange?.([])} className="ml-auto text-slate-500 hover:text-slate-900 dark:hover:text-white font-bold">
            {language === "bn" ? "বাতিল" : "Clear selection"}
          </button>
        </div>
      )}

      <div className="overflow-x-auto">
        <table className="w-full text-xs border-collapse" aria-busy={loading}>
          {caption && <caption className="sr-only">{tr(caption, language)}</caption>}
          <thead className="sticky top-0 z-[2] bg-slate-50 dark:bg-slate-950 text-slate-500 dark:text-slate-400 uppercase text-[10px] tracking-wider">
            <tr className="border-b border-slate-200 dark:border-slate-800">
              {selectable && (
                <th scope="col" className="sticky left-0 z-[3] w-11 px-3 py-3 bg-slate-50 dark:bg-slate-950">
                  <input
                    type="checkbox"
                    aria-label={language === "bn" ? "সব নির্বাচন" : "Select all"}
                    checked={state === "all"}
                    ref={(el) => {
                      if (el) el.indeterminate = state === "some";
                    }}
                    onChange={() => onSelectionChange?.(toggleAll(selected, pageKeys))}
                    disabled={rows.length === 0}
                    className="accent-emerald-600"
                  />
                </th>
              )}
              {columns.map((col, i) => {
                const dir = col.sortKey ? sortDirection(sort, col.sortKey) : "none";
                const Icon = dir === "asc" ? ArrowUp : dir === "desc" ? ArrowDown : ChevronsUpDown;
                const pinned = i === 0 ? `sticky ${pinOffset} z-[3] bg-slate-50 dark:bg-slate-950` : "";
                return (
                  <th
                    key={col.key}
                    scope="col"
                    style={col.width ? { width: col.width, minWidth: col.width } : undefined}
                    aria-sort={dir === "asc" ? "ascending" : dir === "desc" ? "descending" : col.sortKey ? "none" : undefined}
                    className={`px-4 py-3 font-bold whitespace-nowrap ${ALIGN[col.align ?? "left"]} ${pinned}`}
                  >
                    {col.sortKey && onSortChange ? (
                      <button
                        type="button"
                        onClick={() => onSortChange(nextSort(sort, col.sortKey!))}
                        className={`inline-flex items-center gap-1 uppercase tracking-wider font-bold hover:text-slate-900 dark:hover:text-white ${dir !== "none" ? "text-emerald-700 dark:text-emerald-400" : ""}`}
                        data-sort-key={col.sortKey}
                      >
                        {tr(col.header, language)}
                        <Icon className="w-3 h-3" aria-hidden="true" />
                      </button>
                    ) : (
                      tr(col.header, language)
                    )}
                  </th>
                );
              })}
            </tr>
          </thead>

          <tbody className={`divide-y divide-slate-100 dark:divide-slate-800/80 transition-opacity ${loading && rows.length > 0 ? "opacity-60" : ""}`}>
            {showSkeleton &&
              Array.from({ length: skeletonRows }, (_, r) => (
                <tr key={`sk-${r}`} data-testid="skeleton-row">
                  {Array.from({ length: colCount }, (_, c) => (
                    <td key={c} className="px-4 py-3.5">
                      <div className="h-3 rounded bg-slate-100 dark:bg-slate-800 animate-pulse" style={{ width: `${55 + ((r * 7 + c * 13) % 40)}%` }} />
                    </td>
                  ))}
                </tr>
              ))}

            {!showSkeleton && rows.length === 0 && (
              <tr>
                <td colSpan={colCount} className="p-0">
                  {empty ?? <EmptyState title={emptyTitle} body={emptyBody} action={emptyAction} />}
                </td>
              </tr>
            )}

            {rows.map((row, index) => {
              const key = rowKey(row);
              const isSelected = selected.includes(key);
              const extra = rowProps?.(row) ?? {};
              return (
                <tr
                  key={key}
                  {...extra}
                  data-selected={isSelected || undefined}
                  tabIndex={onRowClick ? 0 : undefined}
                  onClick={onRowClick ? () => onRowClick(row) : undefined}
                  onKeyDown={
                    onRowClick
                      ? (e) => {
                          if (e.target === e.currentTarget && (e.key === "Enter" || e.key === " ")) {
                            e.preventDefault();
                            onRowClick(row);
                          }
                        }
                      : undefined
                  }
                  className={`group text-slate-700 dark:text-slate-300 ${onRowClick ? "cursor-pointer" : ""} ${isSelected ? "bg-emerald-50/60 dark:bg-emerald-950/20" : "hover:bg-slate-50 dark:hover:bg-slate-800/40"}`}
                >
                  {selectable && (
                    <td className="sticky left-0 z-[1] w-11 px-3 py-3 bg-white dark:bg-slate-900 group-hover:bg-slate-50 dark:group-hover:bg-slate-800" onClick={(e) => e.stopPropagation()}>
                      <input
                        type="checkbox"
                        aria-label={language === "bn" ? "সারি নির্বাচন" : "Select row"}
                        checked={isSelected}
                        onChange={() => onSelectionChange?.(toggleKey(selected, key))}
                        className="accent-emerald-600"
                      />
                    </td>
                  )}
                  {columns.map((col, i) => (
                    <td
                      key={col.key}
                      className={`px-4 py-3 align-middle ${ALIGN[col.align ?? "left"]} ${i === 0 ? `sticky ${pinOffset} z-[1] bg-white dark:bg-slate-900 group-hover:bg-slate-50 dark:group-hover:bg-slate-800` : ""} ${col.className ?? ""}`}
                    >
                      {col.cell(row, index)}
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {onPage && <Pager meta={meta} loading={loading} onPage={onPage} />}
    </div>
  );
}
