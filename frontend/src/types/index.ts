export type Language = 'en' | 'bn';

export interface ProductVariant {
  id: string;
  sku: string;
  color?: string;
  size?: string;
  storage?: string;
  /** Full attribute label from the API ("Black · 256GB"); the cart prefers it over color/size/storage. */
  label?: string;
  regularPrice: number;
  sellingPrice: number;
  stock: number;
  image?: string;
}

export interface ProductReview {
  id: string;
  author: string;
  rating: number; // 1 to 5
  date: string;
  comment: string;
  verifiedPurchase: boolean;
  images?: string[];
}

export interface Product {
  id: string;
  slug: string;
  nameEn: string;
  nameBn: string;
  categoryEn: string;
  categoryBn: string;
  brand: string;
  descriptionEn: string;
  descriptionBn: string;
  regularPrice: number;
  sellingPrice: number;
  discountPercent?: number;
  images: string[];
  variants: ProductVariant[];
  inStock: boolean;
  rating: number;
  reviewCount: number;
  featured?: boolean;
  flashSale?: boolean;
  flashSaleClaimed?: number; // percentage 0-100
  reviews?: ProductReview[];
}

export interface CartItem {
  productId: string;
  variantId: string;
  sku: string;
  nameEn: string;
  nameBn: string;
  variantName: string;
  price: number;
  quantity: number;
  maxStock: number;
  image: string;
}

export interface Address {
  fullName: string;
  phone: string;
  /** Ids from the Geo API (/locations/*). Absent only on mock orders that predate FE-02. */
  divisionId?: number;
  districtId?: number;
  upazilaId?: number;
  /** English names, for display in order lists and invoices. */
  division: string;
  district: string;
  upazila: string;
  streetAddress: string;
  /** Decided by the API (/delivery/calculate), one of three zones. */
  deliveryZone: 'inside_dhaka' | 'dhaka_suburbs' | 'outside_dhaka';
}

export interface Customer {
  id: string;
  name: string;
  phone: string;
  email?: string;
}


export type PaymentMethod = 'cod' | 'bkash' | 'nagad' | 'card';

export interface Courier {
  id: string;
  name: string;
  code: 'pathao' | 'steadfast' | 'redx';
  isEnabled: boolean;
  standardRateDhaka: number;
  standardRateOutside: number;
  codFeePercent: number;
}

export interface Coupon {
  code: string;
  type: 'fixed' | 'percentage' | 'free_shipping';
  value: number; // e.g. 200 (BDT) or 10 (%)
  minSpend: number;
  maxDiscount?: number;
  expiryDate: string;
  active: boolean;
  descriptionEn: string;
  descriptionBn: string;
}
