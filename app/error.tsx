"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Application error:", error);
  }, [error]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-4">
      <Card className="max-w-lg w-full p-8 bg-card">
        <div className="text-center space-y-4">
          <div className="text-6xl">💥</div>
          <h1 className="text-2xl font-bold text-white">Application Error</h1>
          <p className="text-muted-foreground">
            {error.message || "Something went wrong in the application"}
          </p>
          {error.digest && (
            <p className="text-xs text-muted-foreground font-mono">
              Error ID: {error.digest}
            </p>
          )}
          <div className="pt-4 space-x-4">
            <Button onClick={reset} className="bg-primary hover:bg-primary/90">
              Try Again
            </Button>
            <Button
              onClick={() => (window.location.href = "/")}
              variant="outline"
              className=""
            >
              Go Home
            </Button>
          </div>
        </div>
      </Card>
    </div>
  );
}
