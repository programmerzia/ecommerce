"use client";

import { useCallback, useEffect, useState } from "react";
import { INBOX_CHANGED_EVENT, inbox } from "@/lib/api/notifications";

/** How often the badge is refreshed while the tab is visible. */
export const UNREAD_POLL_MS = 60_000;

/**
 * The signed-in customer's unread notification count for the header bell. Reads once, then every minute while the tab is visible
 * (a hidden tab does not poll; it refreshes when it becomes visible again), and straight away when the inbox page or the dropdown
 * changes something. A failed read keeps the last number: the bell never shows an error.
 */
export function useUnreadCount(enabled: boolean): [number, (next: number) => void] {
  const [count, setCount] = useState(0);

  const refresh = useCallback(() => {
    inbox
      .unreadCount()
      .then(setCount)
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!enabled) {
      setCount(0);
      return;
    }
    refresh();
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") refresh();
    }, UNREAD_POLL_MS);
    const onVisible = () => document.visibilityState === "visible" && refresh();
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener(INBOX_CHANGED_EVENT, refresh);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener(INBOX_CHANGED_EVENT, refresh);
    };
  }, [enabled, refresh]);

  return [count, setCount];
}
