// Reading the BFF, and keeping each widget's last good answer, so a screen
// that loses the network keeps showing what it had, marked as the last
// update. The script only ever talks to this app's own BFF
// (`connect-src 'self'`), never to a provider or an AI service.
import { get, render, setState, type Json } from "./render";

const CACHE_PREFIX = "mukoko-home:v1:";
/** Cached answers older than this are not shown. */
const CACHE_MAX_AGE_MS = 24 * 60 * 60 * 1000;
const FETCH_TIMEOUT_MS = 10_000;

// News signed in is the person's own: cached apart from the public read,
// and dropped once nobody is signed in on this browser.
const AUTH = document.body.dataset.auth === "in" ? "in" : "out";
const cacheKey = (name: string) =>
  name === "news" ? `${CACHE_PREFIX}${name}:${AUTH}` : CACHE_PREFIX + name;

export function forgetPersonal(): void {
  if (AUTH === "in") return;
  try {
    localStorage.removeItem(`${CACHE_PREFIX}news:in`);
  } catch {
    // Storage unavailable: nothing was kept.
  }
}

/** A widget's last good answer, and the query it answered. */
export function readCache(name: string): { body: Json; query: string } | null {
  try {
    const raw = localStorage.getItem(cacheKey(name));
    if (!raw) return null;
    const saved = JSON.parse(raw) as {
      at?: number;
      query?: string;
      body?: Json;
    };
    if (
      typeof saved.at !== "number" ||
      Date.now() - saved.at > CACHE_MAX_AGE_MS ||
      saved.body === undefined
    ) {
      return null;
    }
    return {
      body: saved.body,
      query: typeof saved.query === "string" ? saved.query : "",
    };
  } catch {
    return null;
  }
}

function writeCache(name: string, query: string, body: Json): void {
  try {
    localStorage.setItem(
      cacheKey(name),
      JSON.stringify({ at: Date.now(), query, body }),
    );
  } catch {
    // Private mode or full storage: the screen still works, uncached.
  }
}

/** GET a BFF route as JSON; null when offline, slow or unreadable. */
export async function getJson(url: string): Promise<Json | null> {
  try {
    const r = await fetch(url, {
      headers: { accept: "application/json" },
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    });
    return r.ok ? ((await r.json()) as Json) : null;
  } catch {
    return null;
  }
}

export type Listener = (name: string, body: Json) => void;

/**
 * Re-read a widget's route (`data-src`, plus `query`) and fill it. A good
 * answer is shown and kept; anything else keeps what is on screen (stale)
 * or says it is not available.
 */
export async function refresh(
  section: HTMLElement,
  listeners: Listener[] = [],
  query = "",
): Promise<boolean> {
  const name = section.dataset.widget ?? "";
  const src = section.dataset.src;
  if (!src) return false;
  const had =
    section.dataset.state === "ready" || section.dataset.state === "stale";
  const join = src.includes("?") ? "&" : "?";
  const body = await getJson(query ? `${src}${join}${query}` : src);
  if (get(body ?? undefined, "status") === "ok" && body) {
    render(section, body);
    setState(section, "ready");
    writeCache(name, query, body);
    for (const l of listeners) l(name, body);
    return true;
  }
  setState(section, had ? "stale" : "unavailable");
  return false;
}

/**
 * Show each widget's last good answer at once, before the network. An
 * answer to another query (another place, another currency) is shown as
 * the last update, never as current.
 */
export function paintFromCache(
  sections: HTMLElement[],
  listeners: Listener[] = [],
  queryFor: (s: HTMLElement) => string = () => "",
): void {
  for (const s of sections) {
    const name = s.dataset.widget ?? "";
    const cached = readCache(name);
    if (!cached) continue;
    render(s, cached.body);
    setState(s, cached.query === queryFor(s) ? "ready" : "stale");
    for (const l of listeners) l(name, cached.body);
  }
}
