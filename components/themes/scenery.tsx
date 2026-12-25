"use client";

import type { ReactNode } from "react";
import { useLight } from "@/lib/hooks/use-light";
import { cn } from "@/lib/utils";
import { SavannaScene } from "./african-christmas/savanna-scene";
import { FallsScene } from "./new-year/falls-scene";

/** The painted places without anything of a season, so they fit all year. */
const PLACES = {
  /** A family around a campfire above Victoria Falls. */
  campfire: { theme: "new-year", scene: <FallsScene fireworks={false} /> },
  /** Elephants, giraffes and a baobab beside the Zambezi. */
  savanna: { theme: "african-christmas", scene: <SavannaScene baobab /> },
};

/**
 * A moving scene that fills its frame, in the light outside. What lies over it
 * can use its colours: --night is the darkest, for shade behind words.
 */
export function Scenery({
  place,
  className,
  children,
}: {
  place: keyof typeof PLACES;
  className?: string;
  children?: ReactNode;
}) {
  const light = useLight();
  const { theme, scene } = PLACES[place];
  return (
    <div
      data-theme={theme}
      data-light={light ?? undefined}
      className={cn(
        "scenery absolute inset-0 overflow-hidden bg-(image:--sky)",
        className,
      )}
    >
      {scene}
      {children}
    </div>
  );
}
