/** The account area's pages, in menu order. Shared by the tab strip (AccountShell) and the header dropdown. */
export interface AccountLink {
  href: string;
  en: string;
  bn: string;
}

export const ACCOUNT_LINKS: AccountLink[] = [
  { href: "/account", en: "Overview", bn: "প্রোফাইল" },
  { href: "/account/orders", en: "Orders", bn: "অর্ডার" },
  { href: "/account/returns", en: "Returns", bn: "রিটার্ন" },
  { href: "/account/reviews", en: "Reviews", bn: "রিভিউ" },
  { href: "/account/addresses", en: "Addresses", bn: "ঠিকানা" },
  { href: "/account/support", en: "Support", bn: "সাপোর্ট" },
  { href: "/account/notifications", en: "Notifications", bn: "নোটিফিকেশন" },
  { href: "/account/wishlist", en: "Wishlist", bn: "উইশলিস্ট" },
  { href: "/account/security", en: "Security", bn: "নিরাপত্তা" },
];
