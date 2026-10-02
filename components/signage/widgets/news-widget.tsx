"use client";

import { useState, useEffect } from "react";
import { Newspaper, Clock } from "lucide-react";
import {
  format,
  formatDistanceToNow,
  parseISO,
  differenceInHours,
} from "date-fns";
import { useNews } from "@/lib/hooks/use-signage-data";

function formatPublishedTime(dateStr: string): string {
  try {
    const date = new Date(dateStr);
    if (isNaN(date.getTime())) return "";
    const hoursAgo = differenceInHours(new Date(), date);
    if (hoursAgo < 24) {
      return formatDistanceToNow(date, { addSuffix: true });
    }
    return format(date, "MMM d, h:mm a");
  } catch {
    return "";
  }
}

const REGION_FLAGS: Record<string, string> = {
  ZW: "🇿🇼",
  US: "🇺🇸",
  SG: "🇸🇬",
};

const REGION_LABELS: Record<string, string> = {
  ZW: "Zimbabwe",
  US: "USA",
  SG: "Singapore",
};

export function NewsWidget() {
  const { data } = useNews();
  const headlines = data?.headlines || [];
  const [activeRegion, setActiveRegion] = useState<"ZW" | "US" | "SG">("ZW");

  const regions: ("ZW" | "US" | "SG")[] = ["ZW", "US", "SG"];

  // Auto-rotate regions every 15s
  useEffect(() => {
    const timer = setInterval(() => {
      setActiveRegion((prev) => {
        const idx = regions.indexOf(prev);
        return regions[(idx + 1) % regions.length];
      });
    }, 15000);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const filtered = headlines
    .filter((h) => h.region === activeRegion)
    .slice(0, 7);

  if (headlines.length === 0) return null;

  return (
    <div className="flex h-full w-full flex-col rounded-2xl bg-black/50 p-6 backdrop-blur-md drop-shadow-lg">
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2 text-lg font-bold text-white/50">
          <Newspaper className="h-5 w-5" />
          News
        </div>
        {/* Region indicator (auto-rotates, view-only) */}
        <div className="flex items-center gap-2">
          {regions.map((r) => (
            <span
              key={r}
              className={`text-xl transition-opacity ${
                activeRegion === r ? "text-white/80" : "text-white/20"
              }`}
            >
              {REGION_FLAGS[r]}
            </span>
          ))}
          <span className="text-sm font-semibold text-white/50">
            {REGION_LABELS[activeRegion]}
          </span>
        </div>
      </div>
      <div className="flex-1 space-y-2 overflow-hidden">
        {filtered.map((headline, i) => (
          <div
            key={`${headline.region}-${i}`}
            className="rounded-lg bg-white/5 px-3 py-2.5"
          >
            <div className="line-clamp-2 text-xl font-semibold leading-tight text-white/90">
              {headline.title}
            </div>
            <div className="mt-1 flex items-center gap-2 text-sm font-medium text-white/40">
              {headline.source && <span>{headline.source}</span>}
              {headline.publishedAt &&
                (() => {
                  const timeStr = formatPublishedTime(headline.publishedAt);
                  return timeStr ? (
                    <span className="flex items-center gap-1">
                      <Clock className="h-3 w-3" />
                      {timeStr}
                    </span>
                  ) : null;
                })()}
            </div>
          </div>
        ))}
        {filtered.length === 0 && (
          <div className="flex flex-1 items-center justify-center text-sm font-semibold text-white/30">
            No headlines
          </div>
        )}
      </div>
    </div>
  );
}
