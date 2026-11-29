"use client";

import { ProductEditorPage } from "@/components/admin/ProductEditorPage";

/** /admin/products/new: the same editor with an empty form. Images queued here upload right after the product is created. */
export default function NewProductPage() {
  return <ProductEditorPage productId={null} />;
}
