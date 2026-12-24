"use client";

import { useEffect } from "react";
import "./globals.css";
import { ProblemScreen } from "@/components/ui/problem-screen";
import { logger } from "@/lib/utils/logger";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    logger.error("The whole page stopped", error);
  }, [error]);

  return (
    <html lang="en">
      <body>
        <ProblemScreen
          title="Something went wrong"
          detail="Your family home stopped working. Trying again usually helps."
          actions={[{ label: "Try again", onSelect: reset }]}
        />
      </body>
    </html>
  );
}
