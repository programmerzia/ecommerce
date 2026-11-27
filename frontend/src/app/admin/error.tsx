"use client";

import { useEffect } from "react";
import { ErrorState } from "@/components/common/ErrorState";

/** An admin screen that threw: shown inside the admin shell, so the menu and sign-out stay usable. */
export default function AdminError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="max-w-xl mx-auto py-10">
      <ErrorState error={{ code: "UNEXPECTED", message: error.message, status: 500 }} digest={error.digest} onRetry={reset} />
    </div>
  );
}
