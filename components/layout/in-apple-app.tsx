"use client";

import type { ReactNode } from "react";
import { useAppleApp } from "@/lib/hooks/use-apple-app";

/** Says something else inside the iPhone and iPad app than everywhere else. */
export function InAppleApp({
  show = null,
  children,
}: {
  /** What the app shows instead. */
  show?: ReactNode;
  children?: ReactNode;
}) {
  return useAppleApp() ? show : children;
}
