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
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="w-full max-w-md rounded-xl border border-border bg-card p-8 backdrop-blur-md">
        <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-error-bg">
          <AlertCircle className="h-6 w-6 text-destructive" />
        </div>
        <h2 className="text-xl font-bold text-white">Display Error</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          The signage display encountered an error. It will attempt to recover
          automatically.
        </p>
        <button
          onClick={reset}
          className="mt-6 inline-flex items-center gap-2 rounded-lg bg-card px-4 py-2 text-sm font-medium text-white hover:bg-white/10"
        >
          <RefreshCw className="h-4 w-4" />
          Reload Display
        </button>
      </div>
    </div>
  );
}
