/** Admin dashboard (RPT-01). Endpoint: docs/API_CONTRACT.md §5.24, permission `reports.view`. */

import { api } from "./client";
import type { Money } from "./money";

export interface SalesFigure {
  amount: Money;
  orders: number;
}

export interface AdminDashboard {
  generated_at: string;
  timezone: string;
  sales: { today: SalesFigure; month: SalesFigure; total: SalesFigure };
  orders: {
    total: number;
    pending: number;
    pending_payment: number;
    pending_confirmation: number;
    confirmed: number;
    processing: number;
    completed: number;
    delivered: number;
    cancelled: number;
    needs_review: number;
  };
  customers: { total: number; new_this_month: number };
  products: { total: number; active: number };
  inventory: { low_stock_variants: number; out_of_stock_variants: number };
  payments: {
    by_method: { method: string; count: number; paid: Money }[];
    by_status: { status: string; count: number; amount: Money }[];
  };
  cod: { collected: Money; outstanding: Money };
  delivery: { window_days: number; delivered: number; returned: number; in_flight: number; success_bp: number | null; average_hours: number | null };
}

/** 9090 -> "90.9%"; null (no delivered or returned parcels) -> "-". Integer basis points, no float on money. */
export function bpToPercentLabel(bp: number | null): string {
  if (bp === null) return "-";
  const whole = Math.trunc(bp / 100);
  const frac = bp % 100;
  return frac === 0 ? `${whole}%` : `${whole}.${String(frac).padStart(2, "0").replace(/0$/, "")}%`;
}

export const adminReports = {
  dashboard: () => api.get<AdminDashboard>("/admin/dashboard", { auth: "staff" }),
};
