"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Ban, Eye, Search, ShieldCheck, Users } from "lucide-react";
import { useToast } from "@/components/common/ToastProvider";
import { ErrorState } from "@/components/common/ErrorState";
import { useStaff } from "@/context/StaffContext";
import {
  MAX_BLOCK_REASON,
  adminCustomers,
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
import { FlashBar, Modal, NoPermission, PageHeading, Pager, cardClass, filterInputClass, ghostButton, inputClass, labelClass, primaryButton, smallButton, useDebounced, useFlash, usePagedList } from "@/components/admin/ui";

const formatWhen = (iso: string | null): string =>
  iso ? new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Dhaka" }).format(new Date(iso)) : "-";

const STATUS_STYLE: Record<CustomerStatus, string> = {
  active: "bg-emerald-100 dark:bg-emerald-500/20 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-500/30",
  blocked: "bg-rose-100 dark:bg-rose-500/20 text-rose-800 dark:text-rose-300 border-rose-200 dark:border-rose-500/30",
};

export default function AdminCustomersPage() {
  const { can } = useStaff();
  const allowed = can("customers.view");

  const [searchInput, setSearchInput] = useState("");
  const search = useDebounced(searchInput);
  const [status, setStatus] = useState<"" | CustomerStatus>("");
  const [openId, setOpenId] = useState<string | null>(null);
  const [flashMessage, flash] = useFlash();

  const list = usePagedList((page) => adminCustomers.list({ q: search, status, page }), JSON.stringify([search, status]), allowed);

  if (!allowed) return <NoPermission what="view customers" />;

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <PageHeading eyebrow="Customers" title="Customers" subtitle="Everyone who has signed in with their phone. Blocking stops sign-in; their orders are untouched." />
      <FlashBar message={flashMessage} />

      <div className={`${cardClass} p-4 flex flex-col lg:flex-row lg:items-center gap-3`}>
        <div className="relative w-full lg:w-96">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input type="text" placeholder="Search name, email or phone (4+ digits)..." value={searchInput} onChange={(e) => setSearchInput(e.target.value)} aria-label="Search customers" className={`${filterInputClass} w-full pl-9`} />
        </div>
        <select value={status} onChange={(e) => setStatus(e.target.value as "" | CustomerStatus)} aria-label="Status" className={filterInputClass}>
          <option value="">Active and blocked</option>
          <option value="active">Active</option>
          <option value="blocked">Blocked</option>
        </select>
        {list.meta && <span className="text-xs text-slate-500 dark:text-slate-400 lg:ml-auto">{list.meta.total} customer{list.meta.total === 1 ? "" : "s"}</span>}
      </div>

      {list.error ? (
        <ErrorState error={list.error} onRetry={list.reload} />
      ) : (
        <div className={`${cardClass} overflow-hidden`}>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-700 dark:text-slate-300" data-testid="customer-table">
              <thead className="bg-slate-50 dark:bg-slate-950 text-slate-500 dark:text-slate-400 uppercase text-[10px] font-bold tracking-wider border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="py-3.5 px-4">Customer</th>
                  <th className="py-3.5 px-4">Phone</th>
                  <th className="py-3.5 px-4">Joined</th>
                  <th className="py-3.5 px-4">Last sign-in</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className={`divide-y divide-slate-100 dark:divide-slate-800/80 ${list.loading ? "opacity-60" : ""}`}>
                {list.items.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition" data-testid={`customer-row-${c.phone}`}>
                    <td className="py-3 px-4">
                      <p className="font-bold text-slate-900 dark:text-white">{c.name || <span className="text-slate-400 font-normal">No name yet</span>}</p>
                      {c.email && <p className="text-[11px] text-slate-500 dark:text-slate-400">{c.email}</p>}
                    </td>
                    <td className="py-3 px-4 font-mono">{localPhone(c.phone)}</td>
                    <td className="py-3 px-4 text-[11px] text-slate-500 dark:text-slate-400">{formatWhen(c.created_at)}</td>
                    <td className="py-3 px-4 text-[11px] text-slate-500 dark:text-slate-400">{formatWhen(c.last_login_at)}</td>
                    <td className="py-3 px-4">
                      <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold border capitalize ${STATUS_STYLE[c.status]}`} data-testid={`customer-status-${c.phone}`}>
                        {c.status === "blocked" && <Ban className="w-3 h-3" />}
                        {c.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button onClick={() => setOpenId(c.id)} className={`${smallButton} inline-flex items-center gap-1`} data-testid={`customer-open-${c.phone}`}>
                        <Eye className="w-3.5 h-3.5" /> Details
                      </button>
                    </td>
                  </tr>
                ))}
                {!list.loading && list.items.length === 0 && (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-slate-500 dark:text-slate-400">
                      <Users className="w-8 h-8 mx-auto mb-2 text-slate-300 dark:text-slate-600" />
                      No customer matches these filters.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          <Pager meta={list.meta} loading={list.loading} onPage={list.setPage} />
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
    <Modal title={customer ? customer.name || localPhone(customer.phone) : "Customer"} subtitle={customer ? `Joined ${formatWhen(customer.created_at)}` : undefined} onClose={onClose} wide>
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
    </Modal>
  );
}
