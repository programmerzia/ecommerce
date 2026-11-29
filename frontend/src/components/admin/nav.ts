/**
 * The admin sidebar, as data. app/admin/layout.tsx renders it; QuickSearch.tsx searches it.
 *
 * To add a page: build `app/admin/<path>/page.tsx`, then add its line to the matching section of NAV_SECTIONS and give it a
 * `permission`. Nothing else needs to change. Items are filtered by the staff member's permissions; the API still enforces the real
 * check. Every entry must point to a page that exists (nav.test.ts checks it). Not built yet: COD settlements (SHP-09).
 */

import {
  Award,
  Banknote,
  BarChart3,
  Boxes,
  FileText,
  FolderTree,
  Image as ImageIcon,
  LayoutDashboard,
  LayoutGrid,
  LifeBuoy,
  MapPin,
  MessageSquare,
  Package,
  PhoneOff,
  ScrollText,
  Settings,
  ShieldCheck,
  ShoppingBag,
  SlidersHorizontal,
  Smartphone,
  Star,
  Tag,
  Truck,
  Undo2,
  UserCog,
  Users,
  type LucideIcon,
} from "lucide-react";

export interface NavItem {
  href: string;
  label: string;
  labelBn: string;
  icon: LucideIcon;
  /** Staff need this permission to see the item. Omit for everyone. */
  permission?: string;
  /** Items that open with the entry of a page not listed here (a detail page) also match by prefix; this is automatic. */
  badgeKey?: "pendingOrders" | "openTickets";
}

export interface NavSection {
  id: string;
  label: string;
  labelBn: string;
  icon: LucideIcon;
  items: NavItem[];
}

export const NAV_SECTIONS: NavSection[] = [
  {
    id: "overview",
    label: "Overview",
    labelBn: "ওভারভিউ",
    icon: LayoutDashboard,
    items: [
      { href: "/admin", label: "Dashboard", labelBn: "ড্যাশবোর্ড", icon: LayoutDashboard },
      { href: "/admin/reports", label: "Reports", labelBn: "রিপোর্ট", icon: BarChart3, permission: "reports.view" },
    ],
  },
  {
    id: "sales",
    label: "Sales",
    labelBn: "বিক্রয়",
    icon: ShoppingBag,
    items: [
      { href: "/admin/orders", label: "Orders", labelBn: "অর্ডার", icon: ShoppingBag, permission: "orders.view", badgeKey: "pendingOrders" },
      { href: "/admin/returns", label: "Returns", labelBn: "রিটার্ন", icon: Undo2, permission: "returns.view" },
      { href: "/admin/shipments", label: "Shipments", labelBn: "শিপমেন্ট", icon: Truck, permission: "shipments.view" },
      { href: "/admin/refunds", label: "Refunds", labelBn: "রিফান্ড", icon: Banknote, permission: "payments.view" },
    ],
  },
  {
    id: "catalog",
    label: "Catalog",
    labelBn: "ক্যাটালগ",
    icon: Package,
    items: [
      { href: "/admin/products", label: "Products", labelBn: "প্রোডাক্ট", icon: Package, permission: "catalog.view" },
      { href: "/admin/categories", label: "Categories", labelBn: "ক্যাটাগরি", icon: FolderTree, permission: "catalog.view" },
      { href: "/admin/brands", label: "Brands", labelBn: "ব্র্যান্ড", icon: Award, permission: "catalog.view" },
      { href: "/admin/attributes", label: "Attributes", labelBn: "অ্যাট্রিবিউট", icon: SlidersHorizontal, permission: "catalog.view" },
      { href: "/admin/inventory", label: "Inventory", labelBn: "ইনভেন্টরি", icon: Boxes, permission: "inventory.view" },
      { href: "/admin/reviews", label: "Reviews", labelBn: "রিভিউ", icon: Star, permission: "reviews.view" },
    ],
  },
  {
    id: "customers",
    label: "Customers",
    labelBn: "কাস্টমার",
    icon: Users,
    items: [
      { href: "/admin/customers", label: "Customers", labelBn: "কাস্টমার", icon: Users, permission: "customers.view" },
      { href: "/admin/blocked-phones", label: "Blocked phones", labelBn: "ব্লক করা ফোন", icon: PhoneOff, permission: "orders.view" },
      { href: "/admin/support", label: "Support", labelBn: "সাপোর্ট", icon: LifeBuoy, permission: "support.view", badgeKey: "openTickets" },
    ],
  },
  {
    id: "marketing",
    label: "Marketing",
    labelBn: "মার্কেটিং",
    icon: Tag,
    items: [
      { href: "/admin/coupons", label: "Coupons", labelBn: "কুপন", icon: Tag, permission: "coupons.view" },
      { href: "/admin/banners", label: "Banners", labelBn: "ব্যানার", icon: ImageIcon, permission: "cms.manage" },
      { href: "/admin/home-sections", label: "Home sections", labelBn: "হোম সেকশন", icon: LayoutGrid, permission: "cms.manage" },
      { href: "/admin/pages", label: "Pages", labelBn: "পেজ", icon: FileText, permission: "cms.manage" },
    ],
  },
  {
    id: "system",
    label: "System",
    labelBn: "সিস্টেম",
    icon: Settings,
    items: [
      { href: "/admin/staff", label: "Staff", labelBn: "স্টাফ", icon: UserCog, permission: "staff.view" },
      { href: "/admin/roles", label: "Roles", labelBn: "রোল", icon: ShieldCheck, permission: "roles.manage" },
      { href: "/admin/notifications", label: "Notifications", labelBn: "নোটিফিকেশন", icon: MessageSquare, permission: "notifications.view" },
      { href: "/admin/sms-gateway", label: "SMS gateway", labelBn: "এসএমএস গেটওয়ে", icon: Smartphone, permission: "sms.configure" },
      { href: "/admin/delivery-zones", label: "Delivery zones", labelBn: "ডেলিভারি জোন", icon: MapPin, permission: "delivery-zones.view" },
      { href: "/admin/settings", label: "Settings", labelBn: "সেটিংস", icon: Settings, permission: "settings.view" },
      { href: "/admin/audit-log", label: "Audit log", labelBn: "অডিট লগ", icon: ScrollText, permission: "audit-logs.view" },
    ],
  },
];

/** The nav item whose page the path belongs to (longest href that prefixes the path), across all sections. */
export function findNavItem(pathname: string, sections: NavSection[] = NAV_SECTIONS): { section: NavSection; item: NavItem } | null {
  let best: { section: NavSection; item: NavItem } | null = null;
  for (const section of sections) {
    for (const item of section.items) {
      const matches = item.href === "/admin" ? pathname === "/admin" : pathname === item.href || pathname.startsWith(`${item.href}/`);
      if (matches && (!best || item.href.length > best.item.href.length)) best = { section, item };
    }
  }
  return best;
}
