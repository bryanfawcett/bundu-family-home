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
import { SIGNAGE_CONFIG } from "@/lib/config/constants";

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
  const { data, isError } = useNews();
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
    .slice(0, SIGNAGE_CONFIG.NEWS_HEADLINES_SHOWN);

  // Someone turned news on, so say why there isn't any.
  if (headlines.length === 0 && !isError) return null;

  return (
    <div className="flex h-full w-full flex-col rounded-2xl bg-display-panel p-6 backdrop-blur-md drop-shadow-lg">
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2 text-lg font-bold text-display-muted">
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
          <span className="text-sm font-semibold text-display-muted">
            {REGION_LABELS[activeRegion]}
          </span>
        </div>
      </div>
      {/* Column-wrapping list: a headline that would only half fit wraps into
          a clipped second column, so the screen never shows a cut-off one. */}
      <div className="flex min-h-0 flex-1 flex-col flex-wrap gap-2 overflow-hidden">
        {filtered.map((headline, i) => (
          <div
            key={`${headline.region}-${i}`}
            className="w-full shrink-0 rounded-lg bg-white/5 px-3 py-2.5"
          >
            <div className="line-clamp-2 text-xl font-semibold leading-tight text-white/90">
              {headline.title}
            </div>
            <div className="mt-1 flex items-center gap-2 text-sm font-medium text-display-muted">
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
          <div className="flex w-full flex-1 items-center justify-center text-sm font-semibold text-display-muted">
            {headlines.length === 0
              ? "News can't be reached right now. It will try again."
              : "No headlines"}
          </div>
        )}
      </div>
    </div>
  );
}
