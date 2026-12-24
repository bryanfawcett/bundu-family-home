"use client";

import { useState, type ReactNode } from "react";
import type { Light } from "@/lib/signage/daylight";
import { LightContext, useLight } from "@/lib/hooks/use-light";

/**
 * Draws a scene in the light outside. When that changes, the new scene loads
 * unseen and then fades in over the old one.
 */
export function Daylit({ children }: { children: ReactNode }) {
  const light = useLight();
  const [shown, setShown] = useState<Light[]>([]);
  if (light && shown.at(-1) !== light) setShown([...shown.slice(-1), light]);

  return shown.map((each, i) => (
    <div
      key={each}
      data-light={each}
      className={i > 0 ? "daybreak absolute inset-0" : "absolute inset-0"}
      onAnimationEnd={(event) => {
        if (event.target === event.currentTarget) setShown([each]);
      }}
    >
      <LightContext value={each}>{children}</LightContext>
    </div>
  ));
}
