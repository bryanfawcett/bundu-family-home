"use client";

import { useState, useEffect } from "react";
import { format } from "date-fns";
import { Countdown } from "@/components/festive/family-tree";
import { useSignageStore } from "@/lib/stores/signage-store";

export function ClockWidget() {
  const clockFormat = useSignageStore((s) => s.clockFormat);
  const [now, setNow] = useState(new Date());

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const timeStr = format(now, clockFormat === "12h" ? "h:mm" : "HH:mm");
  const ampm = clockFormat === "12h" ? format(now, "a") : "";
  const dateStr = format(now, "EEEE, MMMM d");

  return (
    // Sized to its column (container query units), not the viewport: a fixed
    // 10rem clipped two-digit hours ("12:59") inside the 28% left column.
    <div className="@container w-full drop-shadow-lg">
      <div className="flex items-baseline gap-[3cqi] whitespace-nowrap">
        <span
          data-testid="clock-time"
          className="font-display text-[min(10rem,30cqi)] leading-none text-foreground tabular-nums"
        >
          {timeStr}
        </span>
        {ampm && (
          <span className="text-[min(3.75rem,9cqi)] font-bold text-foreground">
            {ampm}
          </span>
        )}
      </div>
      <div className="mt-2 text-[min(3rem,8.5cqi)] font-bold leading-tight text-foreground">
        {dateStr}
      </div>
      <div className="font-display text-[min(2.5rem,8.5cqi)] leading-tight text-mango">
        <Countdown />
      </div>
    </div>
  );
}
