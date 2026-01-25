'use client';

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
        <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900 p-4">
          <div className="max-w-lg w-full p-8 bg-white/10 backdrop-blur-lg border border-white/20 rounded-lg">
            <div className="text-center space-y-4">
              <div className="text-6xl">🚨</div>
              <h1 className="text-2xl font-bold text-white">
                Critical Error
              </h1>
              <p className="text-white/70">
                A critical error occurred in the application
              </p>
              {error.digest && (
                <p className="text-xs text-white/50 font-mono">
                  Error ID: {error.digest}
                </p>
              )}
              <div className="pt-4">
                <button
                  onClick={reset}
                  className="px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-lg"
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
