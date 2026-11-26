"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/components/common/ToastProvider";
import { parseLocalWishlist, wishlistApi, type ApiProductCard, type ApiWishlist } from "@/lib/api";

interface WishlistContextType {
  /** Product ids as strings: the server's list when signed in, the browser's own list for a guest. */
  wishlistIds: string[];
  /** The API's product cards, newest first. Only known when signed in; a guest's list holds ids alone. */
  wishlistCards: ApiProductCard[];
  isLoading: boolean;
  isWishlisted: (productId: string) => boolean;
  toggleWishlist: (productId: string) => Promise<void>;
  removeFromWishlist: (productId: string) => Promise<void>;
}

const STORAGE_KEY = "bd_ecom_wishlist";

const WishlistContext = createContext<WishlistContextType | undefined>(undefined);

function readLocal(): string[] {
  try {
    return parseLocalWishlist(localStorage.getItem(STORAGE_KEY));
  } catch {
    return [];
  }
}

function writeLocal(ids: string[]): void {
  try {
    if (ids.length) localStorage.setItem(STORAGE_KEY, JSON.stringify(ids));
    else localStorage.removeItem(STORAGE_KEY);
  } catch {
    // storage unavailable: the list lasts until reload
  }
}

export function WishlistProvider({ children }: { children: React.ReactNode }) {
  const { user, isLoading: authLoading } = useAuth();
  const toast = useToast();
  const [wishlistIds, setWishlistIds] = useState<string[]>([]);
  const [wishlistCards, setWishlistCards] = useState<ApiProductCard[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const applyServerList = useCallback((list: ApiWishlist) => {
    setWishlistIds(list.items.map((i) => String(i.product_id)));
    setWishlistCards(list.items.map((i) => i.product));
  }, []);

  // Guest: the browser's list. Signed in: push the browser's list to the server once, drop it, then show the server's.
  useEffect(() => {
    if (authLoading) return;
    let cancelled = false;

    if (!user) {
      setWishlistIds(readLocal());
      setWishlistCards([]);
      setIsLoading(false);
      return;
    }

    (async () => {
      setIsLoading(true);
      try {
        for (const id of readLocal()) {
          try {
            await wishlistApi.add(Number(id));
          } catch {
            // an unavailable product or a full list must not block the sign-in
          }
        }
        writeLocal([]);
        const list = await wishlistApi.list();
        if (!cancelled) applyServerList(list);
      } catch (e) {
        if (!cancelled) toast.error(e);
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id, authLoading]);

  const isWishlisted = useCallback((productId: string) => wishlistIds.includes(productId), [wishlistIds]);

  const setMembership = useCallback(
    async (productId: string, wanted: boolean) => {
      if (!user) {
        const next = wanted ? [...new Set([...readLocal(), productId])] : readLocal().filter((id) => id !== productId);
        writeLocal(next);
        setWishlistIds(next);
        return;
      }

      // Optimistic, rolled back if the API refuses
      const before = { ids: wishlistIds, cards: wishlistCards };
      setWishlistIds(wanted ? [productId, ...wishlistIds.filter((id) => id !== productId)] : wishlistIds.filter((id) => id !== productId));
      if (!wanted) setWishlistCards(wishlistCards.filter((c) => String(c.id) !== productId));
      try {
        applyServerList(wanted ? await wishlistApi.add(Number(productId)) : await wishlistApi.remove(Number(productId)));
      } catch (e) {
        setWishlistIds(before.ids);
        setWishlistCards(before.cards);
        toast.error(e);
      }
    },
    [user, wishlistIds, wishlistCards, applyServerList, toast],
  );

  const toggleWishlist = useCallback((productId: string) => setMembership(productId, !wishlistIds.includes(productId)), [setMembership, wishlistIds]);
  const removeFromWishlist = useCallback((productId: string) => setMembership(productId, false), [setMembership]);

  const value = useMemo(
    () => ({ wishlistIds, wishlistCards, isLoading, isWishlisted, toggleWishlist, removeFromWishlist }),
    [wishlistIds, wishlistCards, isLoading, isWishlisted, toggleWishlist, removeFromWishlist],
  );

  return <WishlistContext.Provider value={value}>{children}</WishlistContext.Provider>;
}

export function useWishlist() {
  const ctx = useContext(WishlistContext);
  if (!ctx) {
    throw new Error("useWishlist must be used within a WishlistProvider");
  }
  return ctx;
}
