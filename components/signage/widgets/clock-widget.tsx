"use client";

import { useState, useEffect } from "react";
import { format } from "date-fns";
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
          className="text-[min(10rem,30cqi)] font-light leading-none tracking-tight text-white tabular-nums"
        >
          {timeStr}
        </span>
        {ampm && (
          <span className="text-[min(3.75rem,9cqi)] font-medium text-white/70">
            {ampm}
          </span>
        )}
      </div>
      <div className="mt-4 text-[min(3rem,11cqi)] font-medium leading-tight text-white/70">
        {dateStr}
      </div>
    </div>
  );
}
