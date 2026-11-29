"use client";

import React from "react";
import { PageHeading, NoPermission } from "@/components/admin/ui";
import { DateRangePicker } from "@/components/admin/DateRangePicker";
import { Tabs } from "@/components/admin/Tabs";
import { useStaff } from "@/context/StaffContext";
import { useLocale } from "@/context/LocaleContext";
import { dayLabel, rangeFromParams } from "@/lib/report-range";
import { useUrlParams } from "@/components/admin/useUrlParams";
import type { TabProps } from "./_tabs/shared";
import { SalesTab } from "./_tabs/SalesTab";
import { ProductsTab } from "./_tabs/ProductsTab";
import { ShareTab } from "./_tabs/ShareTab";
import { CustomersTab } from "./_tabs/CustomersTab";
import { OrdersTab } from "./_tabs/OrdersTab";
import { InventoryTab } from "./_tabs/InventoryTab";
import { CodTab } from "./_tabs/CodTab";
import { CouponsTab } from "./_tabs/CouponsTab";

const TABS = [
  { id: "sales", label: { en: "Sales", bn: "বিক্রয়" } },
  { id: "products", label: { en: "Products", bn: "প্রোডাক্ট" } },
  { id: "categories", label: { en: "Categories", bn: "ক্যাটাগরি" } },
  { id: "brands", label: { en: "Brands", bn: "ব্র্যান্ড" } },
  { id: "customers", label: { en: "Customers", bn: "কাস্টমার" } },
  { id: "orders", label: { en: "Orders", bn: "অর্ডার" } },
  { id: "inventory", label: { en: "Inventory", bn: "ইনভেন্টরি" } },
  { id: "cod", label: { en: "COD", bn: "COD" } },
  { id: "coupons", label: { en: "Coupons", bn: "কুপন" } },
] as const;

/** Reports (RPT-02, RPT-03, RPT-04): one screen, a tab per report. The tab, range and filters live in the URL, so a link shares the exact view. */
export default function AdminReportsPage() {
  const { can } = useStaff();
  const { language } = useLocale();
  const lang = language === "bn" ? "bn" : "en";
  const { params, set, ready } = useUrlParams();

  if (!can("reports.view")) return <NoPermission what="view reports" />;

  const range = rangeFromParams(params.from, params.to);
  const tab = TABS.find((t) => t.id === params.tab)?.id ?? "sales";
  const props: TabProps = { range, params, set, enabled: ready, canExport: can("reports.export"), lang };
  const bn = lang === "bn";

  return (
    <div className="space-y-5 max-w-7xl mx-auto">
      <PageHeading eyebrow={bn ? "বিশ্লেষণ" : "Analytics"} title={bn ? "রিপোর্ট" : "Reports"} subtitle={bn ? "ঢাকার সময় অনুযায়ী দিন ধরে হিসাব। বাতিল ছাড়া অর্ডারের আয়।" : "Counted by Asia/Dhaka calendar day. Revenue is orders that are not cancelled."} />
      <DateRangePicker value={range} onChange={(r) => set({ from: r.from, to: r.to })} />
      <p className="hidden print:block text-xs text-slate-600">
        {TABS.find((t) => t.id === tab)?.label[lang]}: {dayLabel(range.from, lang)} - {dayLabel(range.to, lang)}
      </p>
      <div className="print:hidden">
        <Tabs tabs={TABS.map((t) => ({ id: t.id, label: t.label }))} value={tab} onChange={(id) => set({ tab: id === "sales" ? undefined : id, group: undefined, sort: undefined, group_by: undefined, category_id: undefined, brand_id: undefined, slow_days: undefined })} panelId="report-panel" label={{ en: "Reports", bn: "রিপোর্ট" }} />
      </div>
      <div id="report-panel" role="tabpanel" aria-labelledby={`tab-${tab}`}>
        {tab === "sales" && <SalesTab {...props} />}
        {tab === "products" && <ProductsTab {...props} />}
        {tab === "categories" && <ShareTab kind="categories" {...props} />}
        {tab === "brands" && <ShareTab kind="brands" {...props} />}
        {tab === "customers" && <CustomersTab {...props} />}
        {tab === "orders" && <OrdersTab {...props} />}
        {tab === "inventory" && <InventoryTab {...props} />}
        {tab === "cod" && <CodTab {...props} />}
        {tab === "coupons" && <CouponsTab {...props} />}
      </div>
    </div>
  );
}
