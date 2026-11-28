import { NextResponse } from "next/server";

export interface NewsHeadline {
  title: string;
  source: string;
  url: string;
  region: "ZW" | "US" | "SG";
  publishedAt: string;
}

// Use RSS-to-JSON services and free news APIs
// Google News RSS feeds by region
const NEWS_FEEDS: { region: "ZW" | "US" | "SG"; url: string; label: string }[] =
  [
    {
      region: "ZW",
      url: "https://news.google.com/rss/search?q=Zimbabwe&hl=en-ZW&gl=ZW&ceid=ZW:en",
      label: "Zimbabwe",
    },
    {
      region: "US",
      url: "https://news.google.com/rss?hl=en-US&gl=US&ceid=US:en",
      label: "USA",
    },
    {
      region: "SG",
      url: "https://news.google.com/rss?hl=en-SG&gl=SG&ceid=SG:en",
      label: "Singapore",
    },
  ];

function parseRssItems(
  xml: string,
  region: "ZW" | "US" | "SG",
  maxItems: number,
): NewsHeadline[] {
  const items: NewsHeadline[] = [];
  const itemRegex = /<item>([\s\S]*?)<\/item>/g;
  let match;

  while ((match = itemRegex.exec(xml)) !== null && items.length < maxItems) {
    const itemXml = match[1];
    const title =
      itemXml.match(/<title><!\[CDATA\[(.*?)\]\]><\/title>/)?.[1] ||
      itemXml.match(/<title>(.*?)<\/title>/)?.[1] ||
      "";
    const link = itemXml.match(/<link>(.*?)<\/link>/)?.[1] || "";
    const source = itemXml.match(/<source[^>]*>(.*?)<\/source>/)?.[1] || "";
    const pubDate = itemXml.match(/<pubDate>(.*?)<\/pubDate>/)?.[1] || "";

    if (title) {
      items.push({
        title: decodeHtmlEntities(title),
        source: decodeHtmlEntities(source),
        url: link,
        region,
        publishedAt: pubDate,
      });
    }
  }

  return items;
}

function decodeHtmlEntities(text: string): string {
  return text
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#x27;/g, "'")
    // &amp; last, so "&amp;lt;" decodes once to "&lt;" and not on to "<".
    .replace(/&amp;/g, "&");
}

export async function GET() {
  try {
    const results = await Promise.allSettled(
      NEWS_FEEDS.map(async (feed) => {
        const res = await fetch(feed.url, {
          headers: { "User-Agent": "Mozilla/5.0" },
          next: { revalidate: 600 },
        });
        if (!res.ok)
          throw new Error(`Feed ${feed.label} returned ${res.status}`);
        const xml = await res.text();
        return parseRssItems(xml, feed.region, 7);
      }),
    );

    const headlines: NewsHeadline[] = [];
    results.forEach((result) => {
      if (result.status === "fulfilled") {
        headlines.push(...result.value);
      }
    });

    return NextResponse.json({ headlines });
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "Failed to fetch news";
    console.error("News API error:", message);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
