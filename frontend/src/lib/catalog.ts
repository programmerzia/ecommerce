import { Product } from "@/types";

/**
 * Canonical mapping from URL/UI category slugs to Product.categoryEn strings.
 */
export const CATEGORY_SLUG_MAP: Record<string, string> = {
  smartphones: "Smartphones & Tablets",
  audio: "Audio & Accessories",
  "mens-fashion": "Fashion & Lifestyle",
  "womens-fashion": "Women's Fashion",
  computers: "Computers & Gaming",
  home: "Home & Kitchen",
  "home-kitchen": "Home & Kitchen",
  leather: "Leather Goods",
};

export interface ProductFilterOptions {
  query?: string;
  category?: string | null;
  brand?: string | null;
  inStockOnly?: boolean;
  maxPrice?: number;
  sortBy?: "featured" | "price-asc" | "price-desc" | "rating";
}

/**
 * Checks if a product matches a category slug (e.g. "mens-fashion") or exact categoryEn name.
 */
export function matchesCategory(product: Product, category?: string | null): boolean {
  if (!category || category === "all") return true;
  const normalized = CATEGORY_SLUG_MAP[category.toLowerCase()] || category;
  return (
    product.categoryEn.toLowerCase() === normalized.toLowerCase() ||
    product.categoryEn.toLowerCase().includes(normalized.toLowerCase())
  );
}

/**
 * Unified product search, filter, and sort helper shared across Navbar, HomePage, and Catalog.
 */
export function filterProducts(
  products: Product[],
  options: ProductFilterOptions
): Product[] {
  const {
    query = "",
    category = null,
    brand = null,
    inStockOnly = false,
    maxPrice,
    sortBy = "featured",
  } = options;

  const q = query.trim().toLowerCase();

  const filtered = products.filter((product) => {
    if (q) {
      const matchesText =
        product.nameEn.toLowerCase().includes(q) ||
        product.nameBn.toLowerCase().includes(q) ||
        product.brand.toLowerCase().includes(q) ||
        product.categoryEn.toLowerCase().includes(q) ||
        product.variants.some((v) => v.sku.toLowerCase().includes(q));
      if (!matchesText) return false;
    }

    if (!matchesCategory(product, category)) {
      return false;
    }

    if (brand && product.brand !== brand) {
      return false;
    }

    if (inStockOnly && !product.inStock) {
      return false;
    }

    if (typeof maxPrice === "number" && product.sellingPrice > maxPrice) {
      return false;
    }

    return true;
  });

  if (sortBy === "featured") return filtered;

  return [...filtered].sort((a, b) => {
    if (sortBy === "price-asc") return a.sellingPrice - b.sellingPrice;
    if (sortBy === "price-desc") return b.sellingPrice - a.sellingPrice;
    if (sortBy === "rating") return b.rating - a.rating;
    return 0;
  });
}
