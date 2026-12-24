"use client";

import { useSyncExternalStore } from "react";
import { format } from "date-fns";
import { themeParts } from "@/components/themes/theme-parts";
import { useSignageStore } from "@/lib/stores/signage-store";

const currentSecond = () => Math.floor(Date.now() / 1000);

function everySecond(onChange: () => void) {
  const timer = setInterval(onChange, 1000);
  return () => clearInterval(timer);
}

export function ClockWidget() {
  const clockFormat = useSignageStore((s) => s.clockFormat);
  const { DateNote } = themeParts(useSignageStore((s) => s.theme));
  // The server doesn't know this device's time zone, so it leaves a gap.
  const second = useSyncExternalStore(everySecond, currentSecond, () => null);
  const now = second === null ? null : new Date(second * 1000);

  const show = (pattern: string) => (now ? format(now, pattern) : "\u00A0");
  const timeStr = show(clockFormat === "12h" ? "h:mm" : "HH:mm");
  const ampm = clockFormat === "12h" ? show("a") : "";
  const dateStr = show("EEEE, MMMM d");

  return (
    // Sized to its column (container query units), not the viewport: a fixed
    // 10rem clipped two-digit hours ("12:59") inside the 28% left column.
    <div className="@container w-full drop-shadow-lg">
      <div className="flex items-baseline gap-[3cqi] whitespace-nowrap">
        <span
          data-testid="clock-time"
          className="text-[min(10rem,30cqi)] font-light leading-none tracking-tight text-white tabular-nums"
        >
          {timeStr}
        </span>
        {ampm && (
          <span className="text-[min(3.75rem,9cqi)] font-medium text-white/80">
            {ampm}
          </span>
        )}
      </div>
      <div className="mt-4 text-[min(3rem,11cqi)] max-md:portrait:mt-1.5 max-md:portrait:text-[8.5cqi] font-medium leading-tight text-white/80">
        {dateStr}
      </div>
      {DateNote && (
        <div className="mt-1 text-[min(2rem,8cqi)] font-semibold leading-tight text-display-accent">
          <DateNote />
        </div>
      )}
    </div>
  );
}
