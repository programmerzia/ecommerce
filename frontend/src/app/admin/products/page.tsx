"use client";

import React, { useState, useEffect } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  Package,
  Search,
  Plus,
  Edit,
  ExternalLink,
  CheckCircle2,
  XCircle,
  Filter,
  Star,
  Check,
  Download,
  AlertTriangle,
  Boxes,
  Eye,
  SlidersHorizontal,
  ChevronDown
} from "lucide-react";
import { cardToProduct } from "@/lib/api/catalog";
import { useProducts } from "@/lib/use-catalog";
import { useToast } from "@/components/common/ToastProvider";
import { formatPrice } from "@/lib/formatters";
import { Product } from "@/types";
import { useStaff } from "@/context/StaffContext";

const ADMIN_LOOKUP_QUERY = { brands: [], attrs: {}, perPage: 100 };

export default function AdminProductsPage() {
  const { can } = useStaff();
  // Until FE-11 (admin products on /admin/products) this screen lists the public catalogue read-only from the API
  // and keeps edits in local state, as the mockup did.
  const catalogue = useProducts(ADMIN_LOOKUP_QUERY, "admin-products");
  const toast = useToast();
  const [products, setProducts] = useState<Product[]>([]);
  useEffect(() => {
    if (catalogue.data) setProducts(catalogue.data.items.map(cardToProduct));
  }, [catalogue.data]);
  useEffect(() => {
    if (catalogue.error) toast.error(catalogue.error);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [catalogue.error]);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [stockFilter, setStockFilter] = useState<"all" | "in_stock" | "low_stock" | "out_of_stock">("all");
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [showAddModal, setShowAddModal] = useState(false);
  const [editSellingPrice, setEditSellingPrice] = useState<number>(0);
  const [editRegularPrice, setEditRegularPrice] = useState<number>(0);
  const [editInStock, setEditInStock] = useState<boolean>(true);
  const [successToast, setSuccessToast] = useState<string | null>(null);

  // New product state
  const [newTitleEn, setNewTitleEn] = useState("");
  const [newTitleBn, setNewTitleBn] = useState("");
  const [newBrand, setNewBrand] = useState("");
  const [newCategory, setNewCategory] = useState("Smartphones & Tablets");
  const [newPrice, setNewPrice] = useState<number>(10000);
  const [newSku, setNewSku] = useState("");

  // Filtered products
  const filteredProducts = products.filter((prod) => {
    // Search query
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchName = prod.nameEn.toLowerCase().includes(q) || prod.nameBn.includes(q);
      const matchBrand = prod.brand.toLowerCase().includes(q);
      const matchSku = prod.variants.some((v) => v.sku.toLowerCase().includes(q));
      if (!matchName && !matchBrand && !matchSku) return false;
    }

    // Category filter
    if (selectedCategory !== "all" && prod.categoryEn !== selectedCategory) {
      return false;
    }

    // Stock filter
    const totalStock = prod.variants.reduce((sum, v) => sum + v.stock, 0);
    if (stockFilter === "in_stock") return prod.inStock && totalStock > 5;
    if (stockFilter === "low_stock") return prod.inStock && totalStock > 0 && totalStock <= 5;
    if (stockFilter === "out_of_stock") return !prod.inStock || totalStock === 0;

    return true;
  });

  const handleOpenEdit = (product: Product) => {
    setEditingProduct(product);
    setEditSellingPrice(product.sellingPrice);
    setEditRegularPrice(product.regularPrice);
    setEditInStock(product.inStock);
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProduct) return;

    setProducts((prev) =>
      prev.map((p) =>
        p.id === editingProduct.id
          ? {
              ...p,
              sellingPrice: editSellingPrice,
              regularPrice: editRegularPrice,
              inStock: editInStock,
            }
          : p
      )
    );

    setSuccessToast(`Updated pricing & stock status for "${editingProduct.nameEn}".`);
    setEditingProduct(null);
    setTimeout(() => setSuccessToast(null), 2500);
  };

  const handleToggleStock = (productId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setProducts((prev) =>
      prev.map((p) => {
        if (p.id === productId) {
          const nextStock = !p.inStock;
          setSuccessToast(`Product "${p.nameEn}" is now marked as ${nextStock ? "IN STOCK" : "OUT OF STOCK"}.`);
          setTimeout(() => setSuccessToast(null), 2000);
          return { ...p, inStock: nextStock };
        }
        return p;
      })
    );
  };

  const handleAddProduct = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitleEn.trim()) return;

    const newProd: Product = {
      id: `prod-${Date.now()}`,
      slug: newTitleEn.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
      nameEn: newTitleEn,
      nameBn: newTitleBn || newTitleEn,
      categoryEn: newCategory,
      categoryBn: newCategory,
      brand: newBrand || "Generic",
      descriptionEn: "New official product ready for nationwide retail.",
      descriptionBn: "নতুন পণ্য অফিসিয়াল ওয়ারেন্টি সহ।",
      regularPrice: Math.round(newPrice * 1.15),
      sellingPrice: newPrice,
      images: [
        "https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=800&q=80",
      ],
      inStock: true,
      rating: 5.0,
      reviewCount: 1,
      variants: [
        {
          id: `var-${Date.now()}-1`,
          sku: newSku || `SKU-${Date.now().toString().slice(-6)}`,
          regularPrice: Math.round(newPrice * 1.15),
          sellingPrice: newPrice,
          stock: 25,
        },
      ],
    };

    setProducts((prev) => [newProd, ...prev]);
    setShowAddModal(false);
    setSuccessToast(`Product "${newTitleEn}" added to catalog with 25 units.`);
    setNewTitleEn("");
    setNewTitleBn("");
    setNewBrand("");
    setNewSku("");
    setTimeout(() => setSuccessToast(null), 2500);
  };

  const totalCatalogStock = products.reduce(
    (sum, p) => sum + p.variants.reduce((vSum, v) => vSum + v.stock, 0),
    0
  );

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Header with Quick Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
            Catalog & Merchandising
          </span>
          <h1 className="text-2xl font-black text-slate-900 dark:text-white tracking-tight mt-0.5">
            Products & Variants Management
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {products.length} catalog items • {totalCatalogStock} total warehouse units tracked
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={() => {
              setSuccessToast("Product catalog exported as CSV.");
              setTimeout(() => setSuccessToast(null), 2000);
            }}
            className="inline-flex items-center gap-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold text-xs px-3.5 py-2.5 rounded-xl transition shadow-subtle"
          >
            <Download className="w-4 h-4 text-slate-400" />
            <span>Export CSV</span>
          </button>

          {can("catalog.manage") && (
<button
            onClick={() => setShowAddModal(true)}
            className="inline-flex items-center gap-2 bg-emerald-600 hover:bg-emerald-500 dark:bg-emerald-500 dark:hover:bg-emerald-400 text-white dark:text-slate-950 font-extrabold text-xs px-4 py-2.5 rounded-xl transition shadow-sm active:scale-95"
          >
            <Plus className="w-4 h-4" />
            <span>Add New Product</span>
          </button>
)}
        </div>
      </div>

      {/* Success Notification Banner */}
      {successToast && (
        <div className="bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 px-4 py-2.5 rounded-xl text-xs font-bold shadow-sm flex items-center justify-between animate-in fade-in slide-in-from-top-1">
          <div className="flex items-center gap-2">
            <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <span>{successToast}</span>
          </div>
        </div>
      )}

      {/* Filter and Search Bar */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 rounded-2xl flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4 shadow-subtle transition-colors">
        {/* Status Filter Chips */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs">
          {[
            { id: "all", label: `All (${products.length})` },
            { id: "in_stock", label: "In Stock" },
            { id: "low_stock", label: "Low Stock (≤5)" },
            { id: "out_of_stock", label: "Out of Stock" },
          ].map((chip) => {
            const isActive = stockFilter === chip.id;
            return (
              <button
                key={chip.id}
                type="button"
                onClick={() => setStockFilter(chip.id as any)}
                className={`px-3 py-1.5 rounded-xl font-bold transition whitespace-nowrap ${
                  isActive
                    ? "bg-emerald-600 dark:bg-emerald-500 text-white dark:text-slate-950 shadow-sm"
                    : "bg-slate-100 dark:bg-slate-950 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                }`}
              >
                {chip.label}
              </button>
            );
          })}
        </div>

        {/* Category & Search Input */}
        <div className="flex flex-col sm:flex-row items-center gap-2.5">
          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="w-full sm:w-auto bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-white px-3 py-2 rounded-xl text-xs font-medium focus:outline-none focus:border-emerald-500"
          >
            <option value="all">All Categories</option>
            {Array.from(new Set(products.map((p) => p.categoryEn))).map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>

          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search title, brand, SKU..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:border-emerald-500"
            />
          </div>
        </div>
      </div>

      {/* Products Data Table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-subtle transition-colors">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-700 dark:text-slate-300">
            <thead className="bg-slate-50 dark:bg-slate-950 text-slate-500 dark:text-slate-400 uppercase text-[10px] font-bold tracking-wider border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="py-3.5 px-4">Product Details</th>
                <th className="py-3.5 px-4">Category & Brand</th>
                <th className="py-3.5 px-4">Variants & SKUs</th>
                <th className="py-3.5 px-4">Pricing</th>
                <th className="py-3.5 px-4">Quick Stock Toggle</th>
                <th className="py-3.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {filteredProducts.map((product) => {
                const totalStock = product.variants.reduce((sum, v) => sum + v.stock, 0);
                const isLow = totalStock > 0 && totalStock <= 5;
                const isOut = !product.inStock || totalStock === 0;

                return (
                  <tr
                    key={product.id}
                    className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition"
                  >
                    {/* Thumbnail & Title */}
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-3">
                        <div className="relative w-12 h-12 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 overflow-hidden shrink-0">
                          <Image
                            src={product.images[0]}
                            alt={product.nameEn}
                            fill
                            className="object-cover"
                            sizes="48px"
                          />
                        </div>
                        <div>
                          <p className="font-bold text-slate-900 dark:text-white line-clamp-1">
                            {product.nameEn}
                          </p>
                          <p className="text-slate-500 dark:text-slate-400 text-[11px] line-clamp-1">
                            {product.nameBn}
                          </p>
                          <div className="flex items-center gap-1.5 text-[10px] text-amber-500 mt-0.5">
                            <Star className="w-3 h-3 fill-current" />
                            <span className="font-bold">{product.rating}</span>
                            <span className="text-slate-400 dark:text-slate-500">
                              ({product.reviewCount} verified)
                            </span>
                          </div>
                        </div>
                      </div>
                    </td>

                    {/* Category & Brand */}
                    <td className="py-3.5 px-4">
                      <p className="font-bold text-slate-900 dark:text-white">{product.brand}</p>
                      <p className="text-slate-500 dark:text-slate-400 text-[11px]">{product.categoryEn}</p>
                    </td>

                    {/* Variants */}
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-2">
                        <span className="bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 px-2 py-0.5 rounded text-[11px] font-mono font-bold">
                          {product.variants.length} variant(s)
                        </span>
                        <span
                          className={`text-[10px] font-bold font-mono ${
                            isOut
                              ? "text-red-500"
                              : isLow
                              ? "text-amber-500"
                              : "text-emerald-600 dark:text-emerald-400"
                          }`}
                        >
                          {totalStock} units
                        </span>
                      </div>
                      <p className="text-[10px] text-slate-400 font-mono mt-0.5 truncate max-w-[150px]">
                        {product.variants[0]?.sku}
                      </p>
                    </td>

                    {/* Selling Price */}
                    <td className="py-3.5 px-4">
                      <p className="font-mono font-black text-emerald-600 dark:text-emerald-400 text-sm">
                        {formatPrice(product.sellingPrice, "en")}
                      </p>
                      {product.regularPrice > product.sellingPrice && (
                        <p className="font-mono text-slate-400 line-through text-[11px]">
                          {formatPrice(product.regularPrice, "en")}
                        </p>
                      )}
                    </td>

                    {/* Quick Stock Toggle */}
                    <td className="py-3.5 px-4">
                      <button
                        type="button"
                        onClick={(e) => handleToggleStock(product.id, e)}
                        disabled={!can("catalog.manage")}
                        className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-bold transition shadow-subtle ${
                          product.inStock
                            ? "bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800 hover:bg-emerald-200"
                            : "bg-red-100 dark:bg-red-950/60 text-red-800 dark:text-red-300 border border-red-300 dark:border-red-800 hover:bg-red-200"
                        }`}
                        title="Click to quickly toggle In Stock / Out of Stock"
                      >
                        {product.inStock ? (
                          <>
                            <CheckCircle2 className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                            <span>In Stock (Live)</span>
                          </>
                        ) : (
                          <>
                            <XCircle className="w-3 h-3 text-red-600 dark:text-red-400" />
                            <span>Out of Stock</span>
                          </>
                        )}
                      </button>
                    </td>

                    {/* Actions */}
                    <td className="py-3.5 px-4 text-right space-x-1.5 whitespace-nowrap">
                      {can("catalog.manage") && (
<button
                        onClick={() => handleOpenEdit(product)}
                        className="text-slate-600 dark:text-slate-300 hover:text-emerald-600 dark:hover:text-emerald-400 p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition inline-flex items-center gap-1 text-xs font-bold"
                        title="Edit Price & Variants"
                      >
                        <Edit className="w-3.5 h-3.5" />
                        <span>Edit</span>
                      </button>
)}

                      <Link
                        href={`/products/${product.slug}`}
                        target="_blank"
                        className="text-slate-400 hover:text-slate-900 dark:hover:text-white p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition inline-block"
                        title="Preview Public PDP"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Edit Product Modal */}
      {editingProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl max-w-md w-full p-6 space-y-4">
            <div>
              <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                Quick Price & Availability Editor
              </span>
              <h3 className="font-extrabold text-base text-slate-900 dark:text-white">
                Edit Product Pricing
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">{editingProduct.nameEn}</p>
            </div>

            <form onSubmit={handleSaveEdit} className="space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 dark:text-slate-300 font-bold mb-1">
                    Regular Price (৳)
                  </label>
                  <input
                    type="number"
                    value={editRegularPrice}
                    onChange={(e) => setEditRegularPrice(Number(e.target.value))}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-900 dark:text-white font-mono focus:outline-none focus:border-emerald-500"
                    required
                  />
                </div>

                <div>
                  <label className="block text-slate-700 dark:text-slate-300 font-bold mb-1">
                    Selling Price (৳)
                  </label>
                  <input
                    type="number"
                    value={editSellingPrice}
                    onChange={(e) => setEditSellingPrice(Number(e.target.value))}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-900 dark:text-white font-mono font-bold focus:outline-none focus:border-emerald-500"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-700 dark:text-slate-300 font-bold mb-1">
                  Catalog Status
                </label>
                <div className="flex items-center gap-4 bg-slate-50 dark:bg-slate-950 p-2.5 rounded-xl border border-slate-200 dark:border-slate-800">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      name="stockRadio"
                      checked={editInStock}
                      onChange={() => setEditInStock(true)}
                      className="text-emerald-600 focus:ring-emerald-500"
                    />
                    <span className="font-bold text-slate-800 dark:text-slate-200">In Stock</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      name="stockRadio"
                      checked={!editInStock}
                      onChange={() => setEditInStock(false)}
                      className="text-red-600 focus:ring-red-500"
                    />
                    <span className="font-bold text-slate-800 dark:text-slate-200">Out of Stock</span>
                  </label>
                </div>
              </div>

              <div className="pt-2 flex justify-end gap-3 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setEditingProduct(null)}
                  className="px-4 py-2 text-slate-500 hover:text-slate-900 dark:hover:text-white font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 dark:bg-emerald-500 dark:hover:bg-emerald-400 text-white dark:text-slate-950 font-bold rounded-xl transition shadow-sm active:scale-95"
                >
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Product Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl max-w-lg w-full p-6 space-y-4">
            <div>
              <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                Catalog Inventory Expansion
              </span>
              <h3 className="font-extrabold text-base text-slate-900 dark:text-white">
                Add New Catalog Product
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Creates an active SKU and makes it immediately discoverable on storefront
              </p>
            </div>

            <form onSubmit={handleAddProduct} className="space-y-3.5 text-xs">
              <div>
                <label className="block text-slate-700 dark:text-slate-300 font-bold mb-1">
                  Product Title (English) *
                </label>
                <input
                  type="text"
                  placeholder="e.g. Apple MacBook Air M3 15-inch"
                  value={newTitleEn}
                  onChange={(e) => setNewTitleEn(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
                  required
                />
              </div>

              <div>
                <label className="block text-slate-700 dark:text-slate-300 font-bold mb-1">
                  Product Title (বাংলা)
                </label>
                <input
                  type="text"
                  placeholder="e.g. অ্যাপল ম্যাকবুক এয়ার এম৩"
                  value={newTitleBn}
                  onChange={(e) => setNewTitleBn(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 dark:text-slate-300 font-bold mb-1">Category</label>
                  <select
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
                  >
                    <option>Smartphones & Tablets</option>
                    <option>Audio & Gadgets</option>
                    <option>Computers & Gaming</option>
                    <option>Men&apos;s Fashion</option>
                    <option>Women&apos;s Fashion</option>
                  </select>
                </div>
                <div>
                  <label className="block text-slate-700 dark:text-slate-300 font-bold mb-1">Brand</label>
                  <input
                    type="text"
                    placeholder="e.g. Apple / Sony"
                    value={newBrand}
                    onChange={(e) => setNewBrand(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 dark:text-slate-300 font-bold mb-1">
                    Selling Price (BDT ৳) *
                  </label>
                  <input
                    type="number"
                    value={newPrice}
                    onChange={(e) => setNewPrice(Number(e.target.value))}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-900 dark:text-white font-mono focus:outline-none focus:border-emerald-500"
                    required
                  />
                </div>
                <div>
                  <label className="block text-slate-700 dark:text-slate-300 font-bold mb-1">
                    Initial SKU Code
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. MBA-M3-15-SLV"
                    value={newSku}
                    onChange={(e) => setNewSku(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-900 dark:text-white font-mono focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              <div className="pt-2 flex justify-end gap-3 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 text-slate-500 hover:text-slate-900 dark:hover:text-white font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 dark:bg-emerald-500 dark:hover:bg-emerald-400 text-white dark:text-slate-950 font-bold rounded-xl transition shadow-sm active:scale-95"
                >
                  Publish Product
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
