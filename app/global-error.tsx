"use client";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html>
      <body>
        <div className="min-h-screen flex items-center justify-center bg-background p-4">
          <div className="max-w-lg w-full p-8 bg-card border border-border rounded-lg">
            <div className="text-center space-y-4">
              <div className="text-6xl">🚨</div>
              <h1 className="text-2xl font-bold text-white">Critical Error</h1>
              <p className="text-muted-foreground">
                A critical error occurred in the application
              </p>
              {error.digest && (
                <p className="text-xs text-muted-foreground font-mono">
                  Error ID: {error.digest}
                </p>
              )}
              <div className="pt-4">
                <button
                  onClick={reset}
                  className="px-4 py-2 bg-primary hover:bg-primary/90 text-white rounded-lg"
                >
                  Reload Application
                </button>
              </div>
            </div>
          </div>
        </div>
      </body>
    </html>
  );
}
