"use client";

import { useEffect } from "react";
import { ProblemScreen } from "@/components/ui/problem-screen";
import { DISPLAY_PATH } from "@/lib/auth/paths";
import { logger } from "@/lib/utils/logger";

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    logger.error("Application error", error);
  }, [error]);

  return (
    <ProblemScreen
      title="Something went wrong"
      detail="This page stopped working. Trying again usually helps."
      actions={[
        { label: "Try again", onSelect: reset },
        { label: "Go to the display", href: DISPLAY_PATH },
      ]}
    />
  );
}
