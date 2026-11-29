"use client";

/**
 * useUrlParams: a flat string map kept in the page's query string, so a screen is shareable and survives refresh.
 *   const { params, set, ready } = useUrlParams();   // params.tab, set({ tab: "sales", group: "" })
 * It reads `window.location.search` after mount (`ready` turns true then, so the first render matches the server's) and writes with
 * `history.replaceState`; an empty value removes the key. Other keys in the URL are kept.
 */

import { useCallback, useEffect, useState } from "react";

export function useUrlParams(): { params: Record<string, string>; set: (patch: Record<string, string | undefined>) => void; ready: boolean } {
  const [params, setParams] = useState<Record<string, string>>({});
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setParams(Object.fromEntries(new URLSearchParams(window.location.search)));
    setReady(true);
  }, []);

  const set = useCallback((patch: Record<string, string | undefined>) => {
    setParams((current) => {
      const next = { ...current };
      for (const [key, value] of Object.entries(patch)) {
        if (value === undefined || value === "") delete next[key];
        else next[key] = value;
      }
      const query = new URLSearchParams(next).toString();
      window.history.replaceState(window.history.state, "", `${window.location.pathname}${query ? `?${query}` : ""}`);
      return next;
    });
  }, []);

  return { params, set, ready };
}
