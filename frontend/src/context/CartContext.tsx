"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/components/common/ToastProvider";
import {
  ApiError,
  EMPTY_MONEY,
  cartApi,
  guestToken,
  lineForVariant,
  type ApiCart,
  type ApiCartCoupon,
  type ApiCartItem,
  type ApiCartNotice,
  type CouponErrorInput,
  type Money,
  couponDetails,
} from "@/lib/api";

interface CartContextType {
  /** The server cart exactly as the API last answered. Null until the first answer, and for an empty guest. */
  cart: ApiCart | null;
  items: ApiCartItem[];
  /** Units that can be bought (sold-out lines count for nothing). */
  itemCount: number;
  subtotal: Money;
  discountTotal: Money;
  /** subtotal - discount, from the API. Delivery and tax are added at checkout. */
  total: Money;
  coupon: ApiCartCoupon | null;
  /** Lines the API removed because they can no longer be bought; shown until dismissed. */
  removedNotices: ApiCartNotice[];
  dismissRemovedNotices: () => void;
  /** First answer from the API is still pending. */
  isLoading: boolean;
  /** A write is in flight (disables the controls so quantities cannot race). */
  isBusy: boolean;
  isDrawerOpen: boolean;
  openDrawer: () => void;
  closeDrawer: () => void;
  toggleDrawer: () => void;
  /** Adds to the line of that variant. Resolves true when the server accepted it; errors are toasted. */
  addItem: (variantId: number, quantity?: number) => Promise<boolean>;
  updateQuantity: (lineId: number, quantity: number) => Promise<boolean>;
  removeItem: (lineId: number) => Promise<boolean>;
  clearCart: () => Promise<boolean>;
  /** Applies the code. On a rejection the cart is unchanged and `error` says why (put it into words with `couponErrorText`). */
  applyCoupon: (code: string) => Promise<{ success: true } | { success: false; error: CouponErrorInput }>;
  removeCoupon: () => Promise<boolean>;
  lineOfVariant: (variantId: number) => ApiCartItem | undefined;
  /** Display-only delivery estimate in taka chosen in the navbar / checkout. Not part of the server cart. */
  deliveryFee: number;
  setDeliveryFee: (fee: number) => void;
  /** Re-reads the cart (after a stock error, say). */
  refresh: () => Promise<void>;
}

const CartContext = createContext<CartContextType | undefined>(undefined);

/** Codes after which what the shopper sees may be out of date: reload the cart so the steppers match the server. */
const REFRESH_AFTER = new Set(["OUT_OF_STOCK", "PRODUCT_UNAVAILABLE", "NOT_FOUND", "QUANTITY_LIMIT_EXCEEDED"]);

export function CartProvider({ children }: { children: React.ReactNode }) {
  const { user, isLoading: authLoading } = useAuth();
  const toast = useToast();

  const [cart, setCart] = useState<ApiCart | null>(null);
  const [removedNotices, setRemovedNotices] = useState<ApiCartNotice[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [pending, setPending] = useState(0);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [deliveryFee, setDeliveryFee] = useState<number>(60);

  // Writes run one after another so the answers arrive in the order the shopper clicked.
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  // Bumped on every sign-in / sign-out so an answer for the previous owner is dropped.
  const generation = useRef(0);

  const accept = useCallback((next: ApiCart, gen: number) => {
    if (gen !== generation.current) return;
    setCart(next);
    if (next.notices.length) setRemovedNotices((prev) => [...prev, ...next.notices]);
  }, []);

  const read = useCallback(async () => {
    const gen = generation.current;
    if (!guestToken.get() && !user) return;
    try {
      accept(await cartApi.get(), gen);
    } catch (e) {
      if (gen === generation.current) toast.error(e);
    }
  }, [accept, toast, user]);

  // Who owns the cart: load it on start, merge the guest cart after sign-in, forget it after sign-out.
  useEffect(() => {
    if (authLoading) return;
    const gen = ++generation.current;
    let cancelled = false;

    (async () => {
      setIsLoading(true);
      try {
        if (user) {
          const token = guestToken.get();
          if (token) {
            try {
              const merged = await cartApi.merge(token);
              guestToken.clear();
              if (!cancelled) accept(merged, gen);
              return;
            } catch (e) {
              // Keep the guest token so the merge can be retried on the next load; show the customer's own cart meanwhile.
              if (!cancelled) toast.error(e);
            }
          }
          if (!cancelled) accept(await cartApi.get(), gen);
        } else if (guestToken.get()) {
          if (!cancelled) accept(await cartApi.get(), gen);
        } else if (!cancelled) {
          setCart(null);
          setRemovedNotices([]);
        }
      } catch (e) {
        if (!cancelled && !(e instanceof ApiError && e.status === 401)) toast.error(e);
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
    // toast and accept are stable enough; re-running on them would refetch on every language switch
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id, authLoading]);

  /** Runs one write behind the queue. Resolves with the answer, or null after toasting the error. */
  const write = useCallback(
    (call: () => Promise<ApiCart>): Promise<ApiCart | null> => {
      const gen = generation.current;
      setPending((n) => n + 1);
      const run = queue.current.then(async () => {
        try {
          const next = await call();
          accept(next, gen);
          return next;
        } catch (e) {
          if (gen === generation.current) {
            toast.error(e);
            if (e instanceof ApiError && REFRESH_AFTER.has(e.code)) {
              try {
                accept(await cartApi.get(), gen);
              } catch {
                // the toast above already told the shopper something went wrong
              }
            }
          }
          return null;
        } finally {
          setPending((n) => n - 1);
        }
      });
      queue.current = run;
      return run;
    },
    [accept, toast],
  );

  const addItem = useCallback(
    async (variantId: number, quantity = 1) => {
      const next = await write(() => cartApi.add(variantId, quantity));
      if (next) setIsDrawerOpen(true);
      return next !== null;
    },
    [write],
  );

  const updateQuantity = useCallback(async (lineId: number, quantity: number) => (await write(() => cartApi.setQuantity(lineId, quantity))) !== null, [write]);
  const removeItem = useCallback(async (lineId: number) => (await write(() => cartApi.remove(lineId))) !== null, [write]);
  const clearCart = useCallback(async () => (await write(() => cartApi.clear())) !== null, [write]);

  const applyCoupon = useCallback(
    async (code: string) => {
      const gen = generation.current;
      setPending((n) => n + 1);
      try {
        const next = await queue.current.then(() => cartApi.applyCoupon(code.trim()));
        accept(next, gen);
        return { success: true as const };
      } catch (e) {
        const error: CouponErrorInput =
          e instanceof ApiError
            ? { code: e.code, message: e.message, details: couponDetails(e.errors) }
            : { code: "UNEXPECTED", message: null };
        return { success: false as const, error };
      } finally {
        setPending((n) => n - 1);
      }
    },
    [accept],
  );

  const removeCoupon = useCallback(async () => (await write(() => cartApi.removeCoupon())) !== null, [write]);

  const value = useMemo<CartContextType>(
    () => ({
      cart,
      items: cart?.items ?? [],
      itemCount: cart?.item_count ?? 0,
      subtotal: cart?.subtotal ?? EMPTY_MONEY,
      discountTotal: cart?.discount_total ?? EMPTY_MONEY,
      total: cart?.total ?? EMPTY_MONEY,
      coupon: cart?.coupon ?? null,
      removedNotices,
      dismissRemovedNotices: () => setRemovedNotices([]),
      isLoading,
      isBusy: pending > 0,
      isDrawerOpen,
      openDrawer: () => setIsDrawerOpen(true),
      closeDrawer: () => setIsDrawerOpen(false),
      toggleDrawer: () => setIsDrawerOpen((prev) => !prev),
      addItem,
      updateQuantity,
      removeItem,
      clearCart,
      applyCoupon,
      removeCoupon,
      lineOfVariant: (variantId: number) => lineForVariant(cart, variantId),
      deliveryFee,
      setDeliveryFee,
      refresh: read,
    }),
    [cart, removedNotices, isLoading, pending, isDrawerOpen, addItem, updateQuantity, removeItem, clearCart, applyCoupon, removeCoupon, deliveryFee, read],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const context = useContext(CartContext);
  if (!context) {
    throw new Error("useCart must be used within a CartProvider");
  }
  return context;
}
