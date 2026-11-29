"use client";

/**
 * useReport: loads one report for a widget. Each widget owns its state, so one failing call never blanks the page.
 *   const sales = useReport(() => adminReports.sales(range, group), [range.from, range.to, group], ready);
 * `data` stays while a reload runs (`loading` is true); `reload()` is the retry. A response that arrives after the inputs changed is dropped.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { serializeError, type SerializedApiError } from "@/lib/api";

export interface ReportState<T> {
  data: T | null;
  error: SerializedApiError | null;
  loading: boolean;
  reload: () => void;
}

export function useReport<T>(fetcher: () => Promise<T>, deps: readonly unknown[], enabled = true): ReportState<T> {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<SerializedApiError | null>(null);
  const [loading, setLoading] = useState(enabled);
  const [tick, setTick] = useState(0);
  const fetcherRef = useRef(fetcher);
  fetcherRef.current = fetcher;

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    setLoading(true);
    fetcherRef
      .current()
      .then((result) => {
        if (cancelled) return;
        setData(result);
        setError(null);
      })
      .catch((e) => {
        if (cancelled) return;
        setError(serializeError(e));
      })
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, enabled, tick]);

  const reload = useCallback(() => setTick((t) => t + 1), []);
  return { data, error, loading, reload };
}
