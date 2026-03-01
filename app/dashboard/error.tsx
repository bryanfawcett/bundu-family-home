'use client';

import { useEffect } from 'react';
import { AlertCircle, RefreshCw } from 'lucide-react';
import { logger } from '@/lib/utils/logger';

export default function DashboardError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    logger.error('Dashboard error', error);
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="w-full max-w-md rounded-xl border border-border bg-card p-8 shadow-lg">
        <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-error-bg">
          <AlertCircle className="h-6 w-6 text-error-icon" />
        </div>
        <h2 className="text-xl font-bold text-foreground">Dashboard Error</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          Something went wrong loading the dashboard. Your data is safe.
        </p>
        {process.env.NODE_ENV !== 'production' && (
          <pre className="mt-4 overflow-auto rounded-lg bg-muted p-3 text-xs text-foreground">
            {error.message}
          </pre>
        )}
        <button
          onClick={reset}
          className="mt-6 inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"
        >
          <RefreshCw className="h-4 w-4" />
          Try Again
        </button>
      </div>
    </div>
  );
}
