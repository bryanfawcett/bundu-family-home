/**
 * @jest-environment node
 */
import { GET } from "@/app/api/signage/news/route";

const realFetch = global.fetch;
const feed = (...items: string[]) =>
  `<rss><channel><title>Feed</title>${items.join("")}</channel></rss>`;
const item = (title: string, date: string) =>
  `<item><title>${title}</title><link>https://news.example/a</link><pubDate>${date}</pubDate></item>`;

let answers: Record<string, () => Promise<Response>>;

beforeEach(() => {
  answers = {};
  global.fetch = jest.fn((url: string) => {
    const host = new URL(url).hostname;
    return (
      answers[host] ?? (async () => new Response("Sorry", { status: 503 }))
    )();
  }) as unknown as typeof fetch;
  jest.spyOn(console, "warn").mockImplementation(() => {});
  jest.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  global.fetch = realFetch;
  jest.restoreAllMocks();
});

it("reads each region's feeds, newest first, with the publisher's name", async () => {
  answers["www.newzimbabwe.com"] = async () =>
    new Response(
      feed(
        item(
          "Farmer&#8217;s claim &amp;amp; more",
          "Wed, 23 Dec 2026 05:00:00 +0000",
        ),
      ),
    );
  answers["www.newsday.co.zw"] = async () =>
    new Response(
      feed(item("<![CDATA[Newest]]>", "Thu, 24 Dec 2026 05:00:00 +0000")),
    );
  const response = await GET();
  expect(response.status).toBe(200);
  expect((await response.json()).headlines).toEqual([
    expect.objectContaining({
      title: "Newest",
      source: "NewsDay",
      region: "ZW",
    }),
    expect.objectContaining({
      title: "Farmer\u2019s claim &amp; more",
      source: "New Zimbabwe",
    }),
  ]);
});

it("still answers when some feeds refuse or fail", async () => {
  answers["feeds.bbci.co.uk"] = async () =>
    new Response(feed(item("Snow", "Thu, 24 Dec 2026 05:00:00 +0000")));
  answers["www.straitstimes.com"] = () => Promise.reject(new Error("timeout"));
  const { headlines } = await (await GET()).json();
  expect(headlines).toHaveLength(1);
});

it("says it failed when no feed answers, instead of sending an empty list", async () => {
  expect((await GET()).status).toBe(502);
});
