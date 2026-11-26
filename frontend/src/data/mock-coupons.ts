import { Coupon } from "@/types";

/** Coupons stay mocked until the Promotions module (FE-07/FE-11). */
export const MOCK_COUPONS: Coupon[] = [
  {
    code: "WELCOME200",
    type: "fixed",
    value: 200,
    minSpend: 1500,
    expiryDate: "2026-12-31",
    active: true,
    descriptionEn: "৳200 OFF on your first purchase above ৳1,500",
    descriptionBn: "১,৫০০ টাকার অধিক অর্ডারে ২০০ টাকা নিশ্চিত ছাড়"
  },
  {
    code: "EID10",
    type: "percentage",
    value: 10,
    minSpend: 3000,
    maxDiscount: 500,
    expiryDate: "2026-12-31",
    active: true,
    descriptionEn: "10% OFF up to ৳500 on orders above ৳3,000",
    descriptionBn: "৩,০০০ টাকার অধিক অর্ডারে ১০% ছাড় (সর্বোচ্চ ৫০০ টাকা)"
  },
  {
    code: "FREESHIP",
    type: "free_shipping",
    value: 0,
    minSpend: 2500,
    expiryDate: "2026-12-31",
    active: true,
    descriptionEn: "Free Nationwide Delivery on orders above ৳2,500",
    descriptionBn: "২,৫০০ টাকার অধিক অর্ডারে ফ্রি ডেলিভারি"
  }
];
