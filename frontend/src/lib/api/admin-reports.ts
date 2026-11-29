/** Admin dashboard (RPT-01) and reports (RPT-02, RPT-03, RPT-04). Endpoints: docs/API_CONTRACT.md §5.24 and §5.24a, permissions `reports.view` / `reports.export`. */

import { api } from "./client";
import type { Money } from "./money";
import { formatBp } from "../report-range";
import type { DateRange, ReportGroup } from "../report-range";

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
  /** Present when the call carried a range (always, from the API's RPT-02 on). */
  period?: ReportPeriod;
  comparison?: DashboardComparison;
}

export interface ReportPeriod {
  from: string;
  to: string;
  days: number;
  timezone: string;
}

/** `change_bp` is null when the previous value is 0 ("no previous data"). */
export interface Comparison<T> {
  value: T;
  previous: T;
  change_bp: number | null;
}

export interface DashboardComparison {
  previous_period: ReportPeriod;
  revenue: Comparison<Money>;
  orders: Comparison<number>;
  average_order_value: Comparison<Money>;
  new_customers: Comparison<number>;
}

export interface SalesRow {
  orders: number;
  cancelled_orders: number;
  gross_sales: Money;
  discounts: Money;
  delivery_charges: Money;
  tax: Money;
  refunds: Money;
  refund_count: number;
  net_sales: Money;
  total_revenue: Money;
  average_order_value: Money;
}
export interface SalesReport {
  period: ReportPeriod;
  group: ReportGroup;
  series: (SalesRow & { date: string })[];
  totals: SalesRow;
}

export type ProductSort = "units" | "revenue" | "margin";
export interface ProductSalesRow {
  product_id: number;
  variant_id: number | null;
  sku: string | null;
  name_en: string;
  name_bn: string;
  variant_label_en: string | null;
  variant_label_bn: string | null;
  units: number;
  revenue: Money;
  cost: Money;
  gross_margin: Money;
  margin_bp: number | null;
  units_without_cost: number;
}
export interface ProductsReport {
  period: ReportPeriod;
  group_by: "product" | "variant";
  sort: ProductSort;
  limit: number;
  items: ProductSalesRow[];
  no_sales: { id: number; name_en: string; name_bn: string; category_id: number | null; brand_id: number | null }[];
}

export interface ShareRow {
  id: number | null;
  name_en: string;
  name_bn: string;
  products_sold: number;
  units: number;
  revenue: Money;
  cost: Money;
  gross_margin: Money;
  share_bp: number | null;
}
export interface ShareReport {
  period: ReportPeriod;
  total_revenue: Money;
  rows: ShareRow[];
}

export interface CustomersReport {
  period: ReportPeriod;
  orders: number;
  customers: number;
  new_customers: number;
  returning_customers: number;
  new_share_bp: number | null;
  orders_per_customer: string;
  guest_orders: number;
  guest_share_bp: number | null;
  registrations: number;
  top_customers: {
    phone: string;
    name: string;
    is_guest: boolean;
    orders: number;
    spend: Money;
    average_order_value: Money;
    last_order_at: string | null;
    is_new: boolean;
    /** Not in the contract today; used for the link when the API adds it. */
    customer_id?: number | null;
  }[];
}

export interface OrdersReport {
  period: ReportPeriod;
  total: number;
  by_status: Record<string, number>;
  by_payment_method: { method: string; orders: number; revenue: Money }[];
  by_zone: { code: string; orders: number; revenue: Money }[];
  by_district: { district_id: number | null; name_en: string; name_bn: string; orders: number; revenue: Money }[];
  cancellation_reasons: { reason: string | null; count: number }[];
  timings: Record<"confirmed" | "dispatched" | "delivered", { average_minutes: number | null; orders: number }>;
}

export interface StockLine {
  variant_id: number;
  product_id: number;
  sku: string | null;
  name_en: string;
  name_bn: string;
  on_hand: number;
  reserved: number;
  available: number;
  low_stock_threshold: number | null;
}
export interface InventoryReport {
  period: ReportPeriod;
  valuation: { units_on_hand: number; at_cost: Money; at_selling_price: Money; units_without_cost: number };
  low_stock: { count: number; items: StockLine[] };
  out_of_stock: { count: number; items: StockLine[] };
  slow_movers: { days: number; count: number; items: (StockLine & { last_sold_at: string | null; value_at_cost: Money })[] };
  movements: { type: string; movements: number; units_in: number; units_out: number; reserved_change: number }[];
}

export interface CodFigures {
  shipments: number;
  delivered: number;
  returned: number;
  in_flight: number;
  cancelled: number;
  success_bp: number | null;
  return_bp: number | null;
  cod_collected: Money;
  cod_settled: Money;
  cod_outstanding: Money;
  cod_returned: Money;
  cod_at_risk: Money;
}
export interface CodReport {
  period: ReportPeriod;
  totals: CodFigures;
  by_courier: (CodFigures & { courier: string })[];
  by_zone: (CodFigures & { zone: string })[];
}

export interface CouponsReport {
  period: ReportPeriod;
  totals: { redemptions: number; discount: Money; delivery_discount: Money };
  coupons: { code: string; name_en: string; name_bn: string; type: string; redemptions: number; released: number; discount: Money; delivery_discount: Money }[];
}

export type ExportType = "sales" | "products" | "customers" | "orders" | "inventory" | "cod" | "coupons";



/** 9090 -> "90.9%"; null (no delivered or returned parcels) -> "-". Integer basis points, no float on money. */
export const bpToPercentLabel = (bp: number | null): string => formatBp(bp, "en");

const staffQuery = (range: DateRange | undefined, extra: Record<string, string | number | undefined> = {}) => ({ auth: "staff" as const, query: { from: range?.from, to: range?.to, ...extra } });

export interface ProductsQuery {
  groupBy?: "product" | "variant";
  categoryId?: number;
  brandId?: number;
  sort?: ProductSort;
  limit?: number;
}

export const adminReports = {
  dashboard: (range?: DateRange) => api.get<AdminDashboard>("/admin/dashboard", staffQuery(range)),
  sales: (range: DateRange, group?: ReportGroup) => api.get<SalesReport>("/admin/reports/sales", staffQuery(range, { group })),
  products: (range: DateRange, q: ProductsQuery = {}) =>
    api.get<ProductsReport>("/admin/reports/products", staffQuery(range, { group_by: q.groupBy, category_id: q.categoryId, brand_id: q.brandId, sort: q.sort, limit: q.limit })),
  categories: (range: DateRange) => api.get<ShareReport>("/admin/reports/categories", staffQuery(range)),
  brands: (range: DateRange) => api.get<ShareReport>("/admin/reports/brands", staffQuery(range)),
  customers: (range: DateRange, limit?: number) => api.get<CustomersReport>("/admin/reports/customers", staffQuery(range, { limit })),
  orders: (range: DateRange) => api.get<OrdersReport>("/admin/reports/orders", staffQuery(range)),
  inventory: (range: DateRange, slowDays?: number, limit?: number) => api.get<InventoryReport>("/admin/reports/inventory", staffQuery(range, { slow_days: slowDays, limit })),
  cod: (range: DateRange) => api.get<CodReport>("/admin/reports/cod", staffQuery(range)),
  coupons: (range: DateRange) => api.get<CouponsReport>("/admin/reports/coupons", staffQuery(range)),
};

/** Path of a CSV export (give it to ExportButton, with the same filters as the screen). */
export const exportPath = (type: ExportType): string => `/admin/exports/${type}`;
