"use client";

import { useParams } from "next/navigation";
import { ProductEditorPage } from "@/components/admin/ProductEditorPage";

/** /admin/products/<id>: the full editor (General, Variants and pricing, Images, Stock). */
export default function EditProductPage() {
  const { id } = useParams<{ id: string }>();
  return <ProductEditorPage productId={Number(id)} />;
}
