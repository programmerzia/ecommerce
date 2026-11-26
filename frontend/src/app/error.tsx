"use client";

import { useEffect } from "react";
import { ErrorState } from "@/components/common/ErrorState";

/**
 * The route-level error boundary: anything a page throws that it did not handle itself. API reads in
 * Server Components are caught with `settle()` and shown inline with their request id; what reaches
 * here is unexpected, so we show the Next.js `digest` (the reference in the server log) instead.
 */
export default function RouteError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="store-container py-16 max-w-xl">
      <ErrorState error={{ code: "UNEXPECTED", message: error.message, status: 500 }} digest={error.digest} onRetry={reset} />
    </div>
  );
}
