"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Ban, Eye, ShieldCheck } from "lucide-react";
import { useToast } from "@/components/common/ToastProvider";
import { ErrorState } from "@/components/common/ErrorState";
import { useStaff } from "@/context/StaffContext";
import {
  MAX_BLOCK_REASON,
  adminCustomers,
  customerAddresses,
  placeName,
  type SavedAddress,
  formatMoney,
  humanizeStatus,
  localPhone,
  paymentMethodLabel,
  serializeError,
  type AdminCustomerDetail,
  type AdminCustomerRow,
  type CustomerOrderRow,
  type CustomerStatus,
  type PaginationMeta,
  type SerializedApiError,
} from "@/lib/api";
import { FlashBar, NoPermission, PageHeading, Pager, ghostButton, inputClass, labelClass, primaryButton, smallButton, useFlash, usePagedList } from "@/components/admin/ui";
import { DataTable, type Column } from "@/components/admin/DataTable";
import { FilterBar } from "@/components/admin/FilterBar";
import { Drawer } from "@/components/admin/Drawer";
import { ExportButton } from "@/components/admin/ExportButton";
import { StatusBadge } from "@/components/admin/StatusBadge";

const formatWhen = (iso: string | null): string =>
  iso ? new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Dhaka" }).format(new Date(iso)) : "-";


export default function AdminCustomersPage() {
  const { can } = useStaff();
  const allowed = can("customers.view");

  const [openId, setOpenId] = useState<string | null>(null);
  const [flashMessage, flash] = useFlash();

  // The reports screen links here with ?q=<phone or name>: the search box starts with it.
  const initialQuery = typeof window !== "undefined" ? (new URLSearchParams(window.location.search).get("q") ?? "") : "";
  const list = usePagedList((page, signal, { sort, filters }) => adminCustomers.list({ q: filters.q, status: filters.status as "" | CustomerStatus, sort, page }), "", allowed, {
    initialSort: "-created_at",
    initialFilters: initialQuery ? { q: initialQuery } : {},
  });

  const columns: Column<AdminCustomerRow>[] = [
    {
      key: "customer",
      header: { en: "Customer", bn: "কাস্টমার" },
      sortKey: "name",
      cell: (c) => (
        <div>
          <p className="font-bold text-slate-900 dark:text-white">{c.name || <span className="text-slate-400 font-normal">No name yet</span>}</p>
          {c.email && <p className="text-[11px] text-slate-500 dark:text-slate-400">{c.email}</p>}
        </div>
      ),
    },
    { key: "phone", header: { en: "Phone", bn: "ফোন" }, sortKey: "phone", cell: (c) => <span className="font-mono">{localPhone(c.phone)}</span> },
    { key: "orders", header: { en: "Orders", bn: "অর্ডার" }, align: "right", cell: (c) => <span className="font-mono font-bold" data-testid="customer-orders-count">{c.orders_count}</span> },
    { key: "spent", header: { en: "Total spent", bn: "মোট খরচ" }, align: "right", cell: (c) => <span className="font-mono whitespace-nowrap">{formatMoney(c.total_spent, "en")}</span> },
    { key: "last-order", header: { en: "Last order", bn: "শেষ অর্ডার" }, cell: (c) => <span className="text-[11px] text-slate-500 dark:text-slate-400 whitespace-nowrap">{formatWhen(c.last_order_at)}</span> },
    { key: "joined", header: { en: "Joined", bn: "যোগ দিয়েছেন" }, sortKey: "created_at", cell: (c) => <span className="text-[11px] text-slate-500 dark:text-slate-400">{formatWhen(c.created_at)}</span> },
    { key: "login", header: { en: "Last sign-in", bn: "শেষ সাইন-ইন" }, sortKey: "last_login_at", cell: (c) => <span className="text-[11px] text-slate-500 dark:text-slate-400">{formatWhen(c.last_login_at)}</span> },
    {
      key: "status",
      header: { en: "Status", bn: "অবস্থা" },
      cell: (c) => (
        <span data-testid={`customer-status-${c.phone}`} className="inline-flex items-center gap-1">
          {c.status === "blocked" && <Ban className="w-3 h-3 text-rose-600" />}
          <StatusBadge status={c.status} />
        </span>
      ),
    },
    {
      key: "actions",
      header: "",
      align: "right",
      cell: (c) => (
        <button onClick={(e) => { e.stopPropagation(); setOpenId(c.id); }} className={`${smallButton} inline-flex items-center gap-1`} data-testid={`customer-open-${c.phone}`}>
          <Eye className="w-3.5 h-3.5" /> Details
        </button>
      ),
    },
  ];

  if (!allowed) return <NoPermission what="view customers" />;

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <PageHeading eyebrow="Customers" title="Customers" subtitle="Everyone who has signed in with their phone. Blocking stops sign-in; their orders are untouched." />
      <FlashBar message={flashMessage} />

      <FilterBar
        values={list.filters}
        onChange={list.setFilters}
        search={{ placeholder: { en: "Search name, email or phone (4+ digits)...", bn: "নাম, ইমেইল বা ফোন (৪+ অঙ্ক)..." } }}
        selects={[{ key: "status", label: { en: "Status", bn: "অবস্থা" }, allLabel: { en: "Active and blocked", bn: "সক্রিয় ও ব্লক" }, options: [{ value: "active", label: { en: "Active", bn: "সক্রিয়" } }, { value: "blocked", label: { en: "Blocked", bn: "ব্লক" } }] }]}
        extra={<>
          <ExportButton path="/admin/exports/customers" filename="customers.csv" visible={can("reports.export")} />
          {list.meta ? <span className="text-xs text-slate-500 dark:text-slate-400 lg:ml-auto">{list.meta.total} customer{list.meta.total === 1 ? "" : "s"}</span> : null}
        </>}
      />

      {list.error ? (
        <ErrorState error={list.error} onRetry={list.reload} />
      ) : (
        <div data-testid="customer-table">
          <DataTable
            columns={columns}
            rows={list.items}
            rowKey={(c) => c.id}
            loading={list.loading}
            sort={list.sort}
            onSortChange={list.setSort}
            meta={list.meta}
            onPage={list.setPage}
            onRowClick={(c) => setOpenId(c.id)}
            rowProps={(c) => ({ "data-testid": `customer-row-${c.phone}` })}
            caption="Customers"
            emptyTitle={{ en: "No customer matches these filters", bn: "ফিল্টারের সাথে কোনো কাস্টমার মেলেনি" }}
          />
        </div>
      )}

      {openId && (
        <CustomerDialog
          id={openId}
          onClose={() => setOpenId(null)}
          onChanged={(updated) => {
            list.setItems((rows) => rows.map((r) => (r.id === updated.id ? ({ ...r, status: updated.status }) : r)));
            flash(`${updated.name || localPhone(updated.phone)} is now ${updated.status}.`);
          }}
        />
      )}
    </div>
  );
}

function CustomerDialog({ id, onClose, onChanged }: { id: string; onClose: () => void; onChanged: (customer: AdminCustomerRow) => void }) {
  const { can } = useStaff();
  const toast = useToast();
  const canManage = can("customers.manage");

  const [customer, setCustomer] = useState<AdminCustomerDetail | null>(null);
  const [error, setError] = useState<SerializedApiError | null>(null);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [addresses, setAddresses] = useState<SavedAddress[] | null>(null);
  const [addressError, setAddressError] = useState<SerializedApiError | null>(null);
  const [history, setHistory] = useState<{ items: CustomerOrderRow[]; meta: PaginationMeta } | null>(null);
  const [historyLoading, setHistoryLoading] = useState(false);

  const load = useCallback(() => {
    adminCustomers
      .get(id)
      .then((c) => {
        setCustomer(c);
        setError(null);
      })
      .catch((e) => setError(serializeError(e)));
  }, [id]);
  useEffect(load, [load]);

  const loadAddresses = useCallback(() => {
    setAddressError(null);
    customerAddresses(id).then(setAddresses).catch((e) => setAddressError(serializeError(e)));
  }, [id]);
  useEffect(loadAddresses, [loadAddresses]);

  const loadHistory = (page: number) => {
    setHistoryLoading(true);
    adminCustomers
      .orders(id, page)
      .then(setHistory)
      .catch((e) => toast.error(e))
      .finally(() => setHistoryLoading(false));
  };

  const toggleBlock = async () => {
    if (!customer) return;
    setBusy(true);
    try {
      const updated = customer.status === "blocked" ? await adminCustomers.unblock(customer.id, reason) : await adminCustomers.block(customer.id, reason);
      // the block endpoints answer with the customer row; stats and orders stay as loaded
      const merged: AdminCustomerDetail = { ...customer, ...updated };
      setCustomer(merged);
      setReason("");
      onChanged(merged);
    } catch (e) {
      toast.error(e);
    } finally {
      setBusy(false);
    }
  };

  const orders = history?.items ?? customer?.recent_orders ?? [];

  return (
    <Drawer open title={customer ? customer.name || localPhone(customer.phone) : "Customer"} subtitle={customer ? `Joined ${formatWhen(customer.created_at)}` : undefined} onClose={onClose} width="max-w-2xl">
      {error ? (
        <ErrorState error={error} onRetry={load} />
      ) : !customer ? (
        <div className="h-40 rounded-xl bg-slate-100 dark:bg-slate-800 animate-pulse" aria-busy="true" />
      ) : (
        <div className="space-y-5 text-xs" data-testid="customer-detail">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {[
              { label: "Orders", value: String(customer.stats.orders) },
              { label: "Cancelled", value: String(customer.stats.cancelled_orders) },
              { label: "Total spent", value: formatMoney(customer.stats.total_spent, "en") },
              { label: "Last order", value: formatWhen(customer.stats.last_order_at) },
            ].map((s) => (
              <div key={s.label} className="bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl p-3">
                <p className="text-[10px] uppercase font-bold text-slate-400">{s.label}</p>
                <p className="font-mono font-black text-slate-900 dark:text-white mt-0.5" data-testid={`customer-stat-${s.label.toLowerCase().replace(/ /g, "-")}`}>{s.value}</p>
              </div>
            ))}
          </div>

          <dl className="grid grid-cols-2 gap-x-6 gap-y-1.5">
            <div><dt className="text-slate-400 inline">Phone: </dt><dd className="inline font-mono">{localPhone(customer.phone)}{customer.phone_verified && <ShieldCheck className="w-3 h-3 text-emerald-600 inline ml-1" />}</dd></div>
            <div><dt className="text-slate-400 inline">Email: </dt><dd className="inline">{customer.email ?? "-"}</dd></div>
            <div><dt className="text-slate-400 inline">Language: </dt><dd className="inline">{customer.locale === "bn" ? "বাংলা" : "English"}</dd></div>
            <div><dt className="text-slate-400 inline">Last sign-in: </dt><dd className="inline">{formatWhen(customer.last_login_at)}</dd></div>
          </dl>

          <div data-testid="customer-addresses">
            <h4 className="font-extrabold text-slate-900 dark:text-white mb-2">Saved addresses</h4>
            {addressError ? (
              <ErrorState error={addressError} onRetry={loadAddresses} />
            ) : addresses === null ? (
              <div className="h-12 rounded-xl bg-slate-100 dark:bg-slate-800 animate-pulse" aria-busy="true" />
            ) : addresses.length === 0 ? (
              <p className="text-slate-500 dark:text-slate-400">No saved addresses.</p>
            ) : (
              <ul className="grid gap-2">
                {addresses.map((a) => (
                  <li key={a.id} className="border border-slate-200 dark:border-slate-800 rounded-xl p-3">
                    <p className="font-bold text-slate-900 dark:text-white">
                      {a.recipient_name} <span className="font-mono font-normal text-slate-500">{localPhone(a.phone)}</span>
                      <span className="ml-2 text-[10px] uppercase font-bold text-slate-400">{a.label}</span>
                      {a.is_default && <span className="ml-2 text-[10px] font-bold text-emerald-700 dark:text-emerald-400">Default</span>}
                    </p>
                    <p className="text-slate-600 dark:text-slate-400">
                      {a.address_line}
                      {a.landmark ? ` (${a.landmark})` : ""}, {placeName({ name_en: a.upazila.name_en ?? "", name_bn: a.upazila.name_bn ?? "" }, "en")}, {a.district.name_en}, {a.division.name_en}
                    </p>
                    {!a.serviceable && <p className="text-[11px] text-amber-700 dark:text-amber-400">We no longer deliver to this area.</p>}
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <h4 className="font-extrabold text-slate-900 dark:text-white">{history ? "Order history" : "Latest orders"}</h4>
              {!history && customer.stats.orders > customer.recent_orders.length && (
                <button onClick={() => loadHistory(1)} className="text-emerald-600 dark:text-emerald-400 font-bold hover:underline" disabled={historyLoading}>
                  Show full history ({customer.stats.orders})
                </button>
              )}
            </div>
            {orders.length === 0 ? (
              <p className="text-slate-500 dark:text-slate-400">No orders yet.</p>
            ) : (
              <div className={`border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden ${historyLoading ? "opacity-60" : ""}`}>
                <table className="w-full text-left">
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {orders.map((o) => (
                      <tr key={o.id}>
                        <td className="py-2 px-3 font-mono font-bold">#{o.order_number}</td>
                        <td className="py-2 px-3">{humanizeStatus(o.status)}</td>
                        <td className="py-2 px-3">{paymentMethodLabel(o.payment_method, "en")}</td>
                        <td className="py-2 px-3 font-mono text-right">{formatMoney(o.grand_total, "en")}</td>
                        <td className="py-2 px-3 text-slate-500 text-right">{formatWhen(o.placed_at)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {history && <Pager meta={history.meta} loading={historyLoading} onPage={loadHistory} />}
              </div>
            )}
          </div>

          {canManage && (
            <div className="border-t border-slate-100 dark:border-slate-800 pt-4 space-y-2">
              <label className={labelClass} htmlFor="cu-reason">
                {customer.status === "blocked" ? "Reason for unblocking (optional)" : "Reason for blocking (optional, kept in the audit log)"}
              </label>
              <textarea id="cu-reason" rows={2} maxLength={MAX_BLOCK_REASON} value={reason} onChange={(e) => setReason(e.target.value)} className={inputClass} data-testid="customer-reason" />
              <div className="flex items-center justify-between gap-3">
                <p className="text-[11px] text-slate-400">
                  {customer.status === "blocked" ? "Unblocking lets them sign in with a phone code again." : "Blocking signs them out everywhere and refuses their next sign-in. Their orders are not touched."}
                </p>
                <button
                  onClick={() => void toggleBlock()}
                  disabled={busy}
                  data-testid="customer-toggle-block"
                  className={customer.status === "blocked" ? primaryButton : "inline-flex items-center gap-2 bg-red-600 hover:bg-red-500 text-white font-extrabold text-xs px-4 py-2.5 rounded-xl disabled:opacity-60"}
                >
                  {busy ? "Working..." : customer.status === "blocked" ? "Unblock customer" : "Block customer"}
                </button>
              </div>
            </div>
          )}
          <div className="flex justify-end">
            <button onClick={onClose} className={ghostButton}>Close</button>
          </div>
        </div>
      )}
    </Drawer>
  );
}
