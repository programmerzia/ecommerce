"use client";

import { useEffect, useState } from "react";
import { catalog, CATALOG_REVALIDATE_SECONDS, type ApiBrand, type ApiCategoryNode, type ApiProductCard, type CatalogQuery } from "@/lib/api/catalog";
import { serializeError, type SerializedApiError } from "@/lib/api/errors";

/** Tiny shared cache so the navbar, mega menu and search box on every page do not refetch the same read. */
const memo = new Map<string, { at: number; promise: Promise<unknown> }>();

export function cachedRead<T>(key: string, load: () => Promise<T>): Promise<T> {
  const hit = memo.get(key);
  if (hit && Date.now() - hit.at < CATALOG_REVALIDATE_SECONDS * 1000) return hit.promise as Promise<T>;
  const promise = load().catch((e) => {
    memo.delete(key);
    throw e;
  });
  memo.set(key, { at: Date.now(), promise });
  return promise;
}

interface Loaded<T> {
  data: T | null;
  loading: boolean;
  error: SerializedApiError | null;
  reload: () => void;
}

function useRead<T>(key: string, load: () => Promise<T>): Loaded<T> {
  const [state, setState] = useState<{ data: T | null; error: SerializedApiError | null; loading: boolean }>({ data: null, error: null, loading: true });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setState((s) => ({ ...s, loading: true, error: null }));
    if (attempt > 0) memo.delete(key);
    cachedRead(key, load)
      .then((data) => !cancelled && setState({ data, error: null, loading: false }))
      .catch((e) => !cancelled && setState({ data: null, error: serializeError(e), loading: false }));
    return () => {
      cancelled = true;
    };
    // `load` is a closure over `key`'s inputs only
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, attempt]);

  return { ...state, reload: () => setAttempt((n) => n + 1) };
}

/** The active category tree (navbar, mega menu, search scope). */
export const useCategories = () => useRead<ApiCategoryNode[]>("categories", () => catalog.categories());

/** First page of active brands (mega menu "popular brands"). */
export const useBrands = () => useRead<ApiBrand[]>("brands", () => catalog.brands(8).then((r) => r.items));

/** Products for a small client-side query: the mega menu spotlight, home tabs. */
export const useProducts = (query: CatalogQuery | null, key: string) =>
  useRead<{ items: ApiProductCard[]; total: number } | null>(query ? `products:${key}` : "products:none", async () =>
    query ? catalog.products(query).then((r) => ({ items: r.items, total: r.meta.total })) : null,
  );
