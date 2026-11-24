"use client";

import React, { useState } from "react";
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
  Check
} from "lucide-react";
import { MOCK_PRODUCTS, CATEGORIES } from "@/data/mock-products";
import { formatPrice } from "@/lib/formatters";
import { Product } from "@/types";

export default function AdminProductsPage() {
  const [products, setProducts] = useState<Product[]>(MOCK_PRODUCTS);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [showAddModal, setShowAddModal] = useState(false);
  const [editSellingPrice, setEditSellingPrice] = useState<number>(0);
  const [editInStock, setEditInStock] = useState<boolean>(true);
  const [successToast, setSuccessToast] = useState<string | null>(null);

  // Filtered products
  const filteredProducts = products.filter((prod) => {
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchName = prod.nameEn.toLowerCase().includes(q) || prod.nameBn.includes(q);
      const matchBrand = prod.brand.toLowerCase().includes(q);
      const matchSku = prod.variants.some((v) => v.sku.toLowerCase().includes(q));
      if (!matchName && !matchBrand && !matchSku) return false;
    }
    if (selectedCategory !== "all") {
      if (prod.categoryEn !== selectedCategory) return false;
    }
    return true;
  });

  const handleOpenEdit = (product: Product) => {
    setEditingProduct(product);
    setEditSellingPrice(product.sellingPrice);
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
              inStock: editInStock,
            }
          : p
      )
    );

    setSuccessToast(`Updated pricing & stock status for "${editingProduct.nameEn}".`);
    setEditingProduct(null);
    setTimeout(() => setSuccessToast(null), 2500);
  };

  const handleToggleStock = (productId: string) => {
    setProducts((prev) =>
      prev.map((p) => (p.id === productId ? { ...p, inStock: !p.inStock } : p))
    );
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-emerald-400">
            Catalog Management
          </span>
          <h1 className="text-2xl font-black text-white tracking-tight mt-0.5">
            Products & Variants
          </h1>
          <p className="text-xs text-slate-400">
            Manage product metadata, variant pricing, SKUs, and stock visibility
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={() => setShowAddModal(true)}
            className="inline-flex items-center gap-2 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-xs px-4 py-2.5 rounded-xl transition shadow-sm active:scale-95"
          >
            <Plus className="w-4 h-4" />
            <span>Add New Product</span>
          </button>
        </div>
      </div>

      {/* Success Toast */}
      {successToast && (
        <div className="bg-emerald-500 text-slate-950 px-4 py-2.5 rounded-xl text-xs font-bold shadow-md flex items-center gap-2 animate-in fade-in">
          <Check className="w-4 h-4" />
          <span>{successToast}</span>
        </div>
      )}

      {/* Filter and Search Bar */}
      <div className="bg-slate-900 border border-slate-800 p-4 rounded-2xl flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          {/* Category Dropdown */}
          <div className="flex items-center gap-2 text-xs">
            <span className="text-slate-400 font-bold">Category:</span>
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="bg-slate-950 border border-slate-800 text-white px-3 py-1.5 rounded-xl text-xs focus:outline-none focus:border-emerald-500"
            >
              <option value="all">All Categories ({products.length})</option>
              {Array.from(new Set(products.map((p) => p.categoryEn))).map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Search Input */}
        <div className="relative w-full md:w-80">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search by title, brand, or SKU..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-3 py-1.5 bg-slate-950 border border-slate-800 rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
          />
        </div>
      </div>

      {/* Products Table */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-300">
            <thead className="bg-slate-950 text-slate-400 uppercase text-[10px] font-bold tracking-wider border-b border-slate-800">
              <tr>
                <th className="py-3 px-4">Product Details</th>
                <th className="py-3 px-4">Category & Brand</th>
                <th className="py-3 px-4">Variants</th>
                <th className="py-3 px-4">Selling Price</th>
                <th className="py-3 px-4">Inventory Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80">
              {filteredProducts.map((product) => {
                const totalStock = product.variants.reduce((sum, v) => sum + v.stock, 0);

                return (
                  <tr key={product.id} className="hover:bg-slate-800/50 transition">
                    {/* Details */}
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-3">
                        <div className="relative w-12 h-12 rounded-lg bg-slate-800 overflow-hidden shrink-0">
                          <Image
                            src={product.images[0]}
                            alt={product.nameEn}
                            fill
                            className="object-cover"
                          />
                        </div>
                        <div>
                          <p className="font-bold text-white line-clamp-1">{product.nameEn}</p>
                          <p className="text-slate-400 text-[11px] line-clamp-1">{product.nameBn}</p>
                          <div className="flex items-center gap-1.5 text-[10px] text-amber-400 mt-0.5">
                            <Star className="w-3 h-3 fill-current" />
                            <span>{product.rating}</span>
                            <span className="text-slate-500">({product.reviewCount} reviews)</span>
                          </div>
                        </div>
                      </div>
                    </td>

                    {/* Category & Brand */}
                    <td className="py-3 px-4">
                      <p className="font-bold text-white">{product.brand}</p>
                      <p className="text-slate-400 text-[11px]">{product.categoryEn}</p>
                    </td>

                    {/* Variants */}
                    <td className="py-3 px-4">
                      <span className="bg-slate-950 border border-slate-800 text-slate-300 px-2.5 py-1 rounded-md font-mono text-[11px]">
                        {product.variants.length} variant(s)
                      </span>
                      <p className="text-[10px] text-slate-500 mt-1 font-mono">
                        Stock: {totalStock} units
                      </p>
                    </td>

                    {/* Selling Price */}
                    <td className="py-3 px-4">
                      <p className="font-mono font-bold text-emerald-400 text-sm">
                        {formatPrice(product.sellingPrice, "en")}
                      </p>
                      {product.regularPrice > product.sellingPrice && (
                        <p className="font-mono text-slate-500 line-through text-[11px]">
                          {formatPrice(product.regularPrice, "en")}
                        </p>
                      )}
                    </td>

                    {/* Stock Status */}
                    <td className="py-3 px-4">
                      <button
                        onClick={() => handleToggleStock(product.id)}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold transition ${
                          product.inStock
                            ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 hover:bg-emerald-500/30"
                            : "bg-red-500/20 text-red-300 border border-red-500/30 hover:bg-red-500/30"
                        }`}
                      >
                        {product.inStock ? (
                          <>
                            <CheckCircle2 className="w-3 h-3" />
                            <span>In Stock</span>
                          </>
                        ) : (
                          <>
                            <XCircle className="w-3 h-3" />
                            <span>Out of Stock</span>
                          </>
                        )}
                      </button>
                    </td>

                    {/* Actions */}
                    <td className="py-3 px-4 text-right space-x-2">
                      <button
                        onClick={() => handleOpenEdit(product)}
                        className="text-slate-400 hover:text-white p-1.5 rounded-lg hover:bg-slate-800 transition"
                        title="Edit Price & Stock"
                      >
                        <Edit className="w-4 h-4" />
                      </button>
                      <Link
                        href={`/products/${product.slug}`}
                        target="_blank"
                        className="text-slate-400 hover:text-emerald-400 p-1.5 rounded-lg hover:bg-slate-800 transition inline-block"
                        title="Preview Public PDP"
                      >
                        <ExternalLink className="w-4 h-4" />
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
          <div className="bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl max-w-md w-full p-6 space-y-4">
            <h3 className="font-extrabold text-base text-white">Edit Product Pricing & Stock</h3>
            <p className="text-xs text-slate-400">{editingProduct.nameEn}</p>

            <form onSubmit={handleSaveEdit} className="space-y-4 text-xs">
              <div>
                <label className="block text-slate-300 font-bold mb-1">
                  Selling Price (BDT ৳)
                </label>
                <input
                  type="number"
                  value={editSellingPrice}
                  onChange={(e) => setEditSellingPrice(Number(e.target.value))}
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-white font-mono focus:outline-none focus:border-emerald-500"
                  required
                />
              </div>

              <div>
                <label className="block text-slate-300 font-bold mb-1">Stock Availability</label>
                <div className="flex items-center gap-4">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      name="stock"
                      checked={editInStock}
                      onChange={() => setEditInStock(true)}
                      className="text-emerald-500"
                    />
                    <span className="text-slate-200">In Stock</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      name="stock"
                      checked={!editInStock}
                      onChange={() => setEditInStock(false)}
                      className="text-emerald-500"
                    />
                    <span className="text-slate-200">Out of Stock</span>
                  </label>
                </div>
              </div>

              <div className="pt-2 flex justify-end gap-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setEditingProduct(null)}
                  className="px-4 py-2 text-slate-400 hover:text-white font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold rounded-xl transition"
                >
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Product Modal (Simulation) */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl max-w-lg w-full p-6 space-y-4">
            <h3 className="font-extrabold text-base text-white">Create New Catalog Product</h3>
            <p className="text-xs text-slate-400">
              Laravel API synchronization ready (Schema adheres to PRD Module 3).
            </p>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-slate-300 font-bold mb-1">Product Title (English) *</label>
                <input
                  type="text"
                  placeholder="e.g. Apple MacBook Air M3 15-inch"
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-white focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block text-slate-300 font-bold mb-1">Product Title (বাংলা) *</label>
                <input
                  type="text"
                  placeholder="e.g. অ্যাপল ম্যাকবুক এয়ার এম৩"
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-white focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-300 font-bold mb-1">Category</label>
                  <select className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-white focus:outline-none focus:border-emerald-500">
                    <option>Smartphones & Tablets</option>
                    <option>Audio & Gadgets</option>
                    <option>Computers & Gaming</option>
                  </select>
                </div>
                <div>
                  <label className="block text-slate-300 font-bold mb-1">Brand</label>
                  <input
                    type="text"
                    placeholder="e.g. Apple"
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-white focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>
            </div>

            <div className="pt-2 flex justify-end gap-3 border-t border-slate-800">
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="px-4 py-2 text-slate-400 hover:text-white font-bold text-xs"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowAddModal(false);
                  setSuccessToast("New product template created!");
                  setTimeout(() => setSuccessToast(null), 2500);
                }}
                className="px-5 py-2 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold rounded-xl text-xs transition"
              >
                Save Product
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
