import { NextResponse } from "next/server";
import type { NewsHeadline } from "@/lib/types/signage";
import { logger } from "@/lib/utils/logger";

type Region = NewsHeadline["region"];

/**
 * Publishers' own feeds. Google News refuses every request that comes from
 * Cloudflare, where this runs, so test a new feed from a Worker first.
 */
const NEWS_FEEDS: { region: Region; source: string; url: string }[] = [
  {
    region: "ZW",
    source: "New Zimbabwe",
    url: "https://www.newzimbabwe.com/feed/",
  },
  { region: "ZW", source: "NewsDay", url: "https://www.newsday.co.zw/feed" },
  {
    region: "US",
    source: "BBC News",
    url: "https://feeds.bbci.co.uk/news/world/us_and_canada/rss.xml",
  },
  {
    region: "US",
    source: "The Guardian",
    url: "https://www.theguardian.com/us-news/rss",
  },
  {
    region: "SG",
    source: "The Straits Times",
    url: "https://www.straitstimes.com/news/singapore/rss.xml",
  },
  {
    region: "SG",
    source: "CNA",
    url: "https://www.channelnewsasia.com/api/v1/rss-outbound-feed?_format=xml&category=10416",
  },
];

const PER_FEED = 4;
/** One slow feed must not hold up the others. */
const TIMEOUT_MS = 5_000;

function readTag(item: string, tag: string): string {
  const text = item.match(new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`))?.[1];
  return decodeEntities(
    (text ?? "").replace(/^\s*<!\[CDATA\[([\s\S]*?)\]\]>\s*$/, "$1"),
  ).trim();
}

const NAMED: Record<string, string> = {
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  amp: "&",
  nbsp: " ",
};

/** In one pass, so "&amp;lt;" decodes once, not twice. */
function decodeEntities(text: string): string {
  return text.replace(
    /&(?:#(\d{1,6})|#x([\da-f]{1,5})|(\w+));/gi,
    (whole, decimal, hex, name) => {
      if (name) return NAMED[name] ?? whole;
      return String.fromCodePoint(
        decimal ? Number(decimal) : Number.parseInt(hex, 16),
      );
    },
  );
}

async function readFeed({
  region,
  source,
  url,
}: (typeof NEWS_FEEDS)[number]): Promise<NewsHeadline[]> {
  const response = await fetch(url, {
    headers: { "User-Agent": "Mozilla/5.0" },
    signal: AbortSignal.timeout(TIMEOUT_MS),
    next: { revalidate: 600 },
  });
  if (!response.ok) throw new Error(`answered ${response.status}`);
  const items = (await response.text()).match(/<item[\s>][\s\S]*?<\/item>/g);
  const headlines = (items ?? [])
    .map((item) => ({
      title: readTag(item, "title"),
      source,
      url: readTag(item, "link"),
      region,
      publishedAt: readTag(item, "pubDate"),
    }))
    .filter(({ title }) => title)
    .slice(0, PER_FEED);
  if (headlines.length === 0) throw new Error("had no headlines");
  return headlines;
}

const newestFirst = (a: NewsHeadline, b: NewsHeadline) =>
  (Date.parse(b.publishedAt) || 0) - (Date.parse(a.publishedAt) || 0);

export async function GET() {
  const results = await Promise.allSettled(NEWS_FEEDS.map(readFeed));
  const headlines = results.flatMap((result, i) => {
    if (result.status === "fulfilled") return result.value;
    logger.warn(`News from ${NEWS_FEEDS[i].source} failed`, {
      reason: String(result.reason),
    });
    return [];
  });

  // An empty list would look like a quiet day, and hide that news is broken.
  if (headlines.length === 0) {
    logger.error("No news feed answered");
    return NextResponse.json({ error: "News is unavailable" }, { status: 502 });
  }
  return NextResponse.json({ headlines: headlines.sort(newestFirst) });
}
