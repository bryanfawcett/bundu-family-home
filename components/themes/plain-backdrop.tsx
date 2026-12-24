"use client";

import { useLight } from "@/lib/hooks/use-light";
import type { Light } from "@/lib/signage/daylight";
import { Daylit } from "./daylit";

/** Mzizi's colours for the light outside, all dark enough for white words. */
const COLOURS: Record<Light, string> = {
  dawn: "from-blue-900 via-purple-800 to-gold",
  day: "from-blue-700 via-blue-800 to-blue-700",
  dusk: "from-purple-900 via-purple-800 to-gold",
  night: "from-slate-900 via-purple-900/20 to-slate-900",
};

/** The normal look's background. */
export function PlainBackdrop() {
  return (
    <Daylit>
      <Plain />
    </Daylit>
  );
}

function Plain() {
  return (
    <div
      className={`absolute inset-0 bg-gradient-to-br ${COLOURS[useLight() ?? "night"]}`}
    />
  );
}
