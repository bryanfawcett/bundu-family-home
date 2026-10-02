"use client";

import { useEffect } from "react";
import { AlertCircle, RefreshCw } from "lucide-react";
import { logger } from "@/lib/utils/logger";

export default function SignageError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    logger.error("Signage error", error);
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-surface-dark px-4">
      <div className="w-full max-w-md rounded-xl border border-surface-dark-border bg-surface-dark-muted p-8 backdrop-blur-md">
        <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-surface-dark-error-bg">
          <AlertCircle className="h-6 w-6 text-surface-dark-error-icon" />
        </div>
        <h2 className="text-xl font-bold text-white">Display Error</h2>
        <p className="mt-2 text-sm text-white/60">
          The signage display encountered an error. It will attempt to recover
          automatically.
        </p>
        <button
          onClick={reset}
          className="mt-6 inline-flex items-center gap-2 rounded-lg bg-surface-dark-muted px-4 py-2 text-sm font-medium text-white hover:bg-white/10"
        >
          <RefreshCw className="h-4 w-4" />
          Reload Display
        </button>
      </div>
    </div>
  );
}
