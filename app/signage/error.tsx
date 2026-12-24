"use client";

import { useEffect } from "react";
import { ProblemScreen } from "@/components/ui/problem-screen";
import { logger } from "@/lib/utils/logger";

/** A display on a wall has nobody next to it, so it recovers on its own. */
const RETRY_MS = 30_000;

export default function SignageError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    logger.error("Signage error", error);
    const timer = setTimeout(reset, RETRY_MS);
    return () => clearTimeout(timer);
  }, [error, reset]);

  return (
    <ProblemScreen
      title="The display stopped working"
      detail="It tries again on its own every half minute."
      actions={[{ label: "Try again now", onSelect: reset }]}
    />
  );
}
