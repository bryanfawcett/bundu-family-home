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
    <div className="drop-shadow-lg">
      <div className="flex items-baseline gap-3">
        <span className="text-[10rem] font-light leading-none tracking-tight text-white">
          {timeStr}
        </span>
        {ampm && (
          <span className="text-6xl font-medium text-white/70">{ampm}</span>
        )}
      </div>
      <div className="mt-4 text-5xl font-medium text-white/70">{dateStr}</div>
    </div>
  );
}
