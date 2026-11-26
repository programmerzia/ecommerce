"use client";

import React, { createContext, useContext, useState, useEffect } from "react";
import { CartItem, Product, ProductVariant, Coupon } from "@/types";
import { calculateCartTotals, clampCartQuantity } from "@/lib/cart-calculations";
import { MOCK_COUPONS } from "@/data/mock-coupons";

interface CartContextType {
  items: CartItem[];
  isDrawerOpen: boolean;
  openDrawer: () => void;
  closeDrawer: () => void;
  toggleDrawer: () => void;
  addItem: (product: Product, variant: ProductVariant, quantity?: number) => void;
  updateQuantity: (variantId: string, quantity: number) => void;
  removeItem: (variantId: string) => void;
  clearCart: () => void;
  coupon: Coupon | null;
  applyCoupon: (code: string) => { success: boolean; message: string };
  removeCoupon: () => void;
  deliveryFee: number;
  setDeliveryFee: (fee: number) => void;
  subtotal: number;
  discount: number;
  grandTotal: number;
  itemCount: number;
}

const CartContext = createContext<CartContextType | undefined>(undefined);

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [coupon, setCoupon] = useState<Coupon | null>(null);
  const [deliveryFee, setDeliveryFee] = useState<number>(60);
  const [isLoaded, setIsLoaded] = useState(false);

  // Load cart from localStorage
  useEffect(() => {
    try {
      const saved = localStorage.getItem("bd_ecom_cart");
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          setItems(parsed);
        }
      }
      const savedCoupon = localStorage.getItem("bd_ecom_coupon");
      if (savedCoupon) {
        setCoupon(JSON.parse(savedCoupon));
      }
    } catch {
      // fallback
    }
    setIsLoaded(true);
  }, []);

  // Save cart to localStorage
  useEffect(() => {
    if (!isLoaded) return;
    try {
      localStorage.setItem("bd_ecom_cart", JSON.stringify(items));
      if (coupon) {
        localStorage.setItem("bd_ecom_coupon", JSON.stringify(coupon));
      } else {
        localStorage.removeItem("bd_ecom_coupon");
      }
    } catch {
      // ignore
    }
  }, [items, coupon, isLoaded]);

  const openDrawer = () => setIsDrawerOpen(true);
  const closeDrawer = () => setIsDrawerOpen(false);
  const toggleDrawer = () => setIsDrawerOpen((prev) => !prev);

  const addItem = (product: Product, variant: ProductVariant, quantity = 1) => {
    setItems((prevItems) => {
      const existingIndex = prevItems.findIndex((i) => i.variantId === variant.id);
      if (existingIndex > -1) {
        const existing = prevItems[existingIndex];
        const newQty = clampCartQuantity(existing.quantity + quantity, variant.stock);
        const updated = [...prevItems];
        updated[existingIndex] = { ...existing, quantity: newQty };
        return updated;
      } else {
        const variantLabel = variant.label ?? [variant.color, variant.size, variant.storage].filter(Boolean).join(" - ");
        const newItem: CartItem = {
          productId: product.id,
          variantId: variant.id,
          sku: variant.sku,
          nameEn: product.nameEn,
          nameBn: product.nameBn,
          variantName: variantLabel || "Standard",
          price: variant.sellingPrice,
          quantity: clampCartQuantity(quantity, variant.stock),
          maxStock: variant.stock,
          image: variant.image || product.images[0] || "",
        };
        return [...prevItems, newItem];
      }
    });
    setIsDrawerOpen(true);
  };

  const updateQuantity = (variantId: string, quantity: number) => {
    setItems((prevItems) =>
      prevItems.map((item) => {
        if (item.variantId === variantId) {
          const clamped = clampCartQuantity(quantity, item.maxStock);
          return { ...item, quantity: clamped };
        }
        return item;
      })
    );
  };

  const removeItem = (variantId: string) => {
    setItems((prevItems) => prevItems.filter((item) => item.variantId !== variantId));
  };

  const clearCart = () => {
    setItems([]);
    setCoupon(null);
    try {
      localStorage.removeItem("bd_ecom_cart");
      localStorage.removeItem("bd_ecom_coupon");
    } catch {
      // ignore
    }
  };

  const applyCoupon = (code: string): { success: boolean; message: string } => {
    const cleanCode = code.trim().toUpperCase();
    const found = MOCK_COUPONS.find((c) => c.code === cleanCode && c.active);
    if (!found) {
      return { success: false, message: "Invalid or expired coupon code" };
    }
    const currentSubtotal = items.reduce((sum, i) => sum + i.price * i.quantity, 0);
    if (currentSubtotal < found.minSpend) {
      return { success: false, message: `Minimum order value of ৳${found.minSpend} required for this coupon` };
    }
    setCoupon(found);
    return { success: true, message: `Coupon ${found.code} applied successfully!` };
  };

  const removeCoupon = () => {
    setCoupon(null);
  };

  const totals = calculateCartTotals(items, coupon, deliveryFee);
  const itemCount = items.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <CartContext.Provider
      value={{
        items,
        isDrawerOpen,
        openDrawer,
        closeDrawer,
        toggleDrawer,
        addItem,
        updateQuantity,
        removeItem,
        clearCart,
        coupon,
        applyCoupon,
        removeCoupon,
        deliveryFee,
        setDeliveryFee,
        subtotal: totals.subtotal,
        discount: totals.discount,
        grandTotal: totals.grandTotal,
        itemCount,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const context = useContext(CartContext);
  if (!context) {
    throw new Error("useCart must be used within a CartProvider");
  }
  return context;
}
