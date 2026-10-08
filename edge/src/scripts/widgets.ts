// Mukoko Home's island script (mukoko-home#30, decision H1): the only client
// script the app ships. Astro bundles it to a file under /_assets/, allowed
// by `script-src 'self'`; nothing is inline. It never talks to anything but
// this app's own BFF (`connect-src 'self'`), and never to an AI service.
//
// - Ticks the clock, from this screen's own time.
// - Fills each widget from its BFF route (`data-src`) and re-reads it every
//   refresh interval. Text goes in with textContent only; links only to
//   news.mukoko.com.
// - Keeps each widget's last good answer in localStorage, so a wall that
//   loses the network keeps showing what it had, marked as the last update.
// - In wall mode, keeps the screen awake (Screen Wake Lock API).

type Json = null | boolean | number | string | Json[] | { [k: string]: Json };
type State = "loading" | "ready" | "stale" | "unavailable";

const CACHE_PREFIX = "mukoko-home:v1:";
/** Cached answers older than this are not shown. */
const CACHE_MAX_AGE_MS = 24 * 60 * 60 * 1000;
const FETCH_TIMEOUT_MS = 10_000;
const NEWS_HOST = "https://news.mukoko.com/";

function get(obj: Json | undefined, path: string): Json | undefined {
  let cur: Json | undefined = obj;
  for (const key of path.split(".")) {
    if (cur === null || typeof cur !== "object" || Array.isArray(cur)) {
      return undefined;
    }
    cur = cur[key];
  }
  return cur;
}

function text(v: Json | undefined): string {
  if (v === null || v === undefined || v === "") return "–";
  if (typeof v === "number") return String(v);
  if (typeof v === "string") return v;
  return "–";
}

/** Elements of `root` that belong to it, not to a list item template. */
function own<E extends Element>(root: Element, selector: string): E[] {
  return [...root.querySelectorAll<E>(selector)].filter(
    (el) => !el.closest("template"),
  );
}

function setGroup(
  host: HTMLElement,
  group: Json | undefined,
  day: Json | undefined,
) {
  host.dataset.group = typeof group === "string" ? group : "cloudy";
  host.dataset.day = day === false ? "false" : "true";
}

function fillList(list: HTMLElement, items: Json | undefined): number {
  const tpl = list.querySelector("template");
  // A static list: removing items while iterating is safe.
  for (const li of list.querySelectorAll(":scope > li")) li.remove();
  if (!tpl || !Array.isArray(items)) return 0;
  for (const item of items) {
    const node = tpl.content.cloneNode(true) as DocumentFragment;
    for (const el of node.querySelectorAll<HTMLElement>("[data-item]")) {
      el.textContent = text(get(item, el.dataset.item ?? ""));
    }
    for (const a of node.querySelectorAll<HTMLAnchorElement>("[data-href]")) {
      const href = get(item, a.dataset.href ?? "");
      if (typeof href === "string" && href.startsWith(NEWS_HOST)) a.href = href;
    }
    for (const host of node.querySelectorAll<HTMLElement>(
      "[data-group-host]",
    )) {
      setGroup(host, get(item, "group"), get(item, "is_day"));
    }
    list.append(node);
  }
  return items.length;
}

function render(section: HTMLElement, body: Json): void {
  for (const el of own<HTMLElement>(section, "[data-field]")) {
    const v = get(body, el.dataset.field ?? "");
    // An optional field (the city) shows nothing rather than a dash.
    el.textContent =
      el.hasAttribute("data-optional") && (v === null || v === undefined)
        ? ""
        : text(v);
  }
  for (const el of own<HTMLElement>(section, "[data-when]")) {
    el.hidden = get(body, el.dataset.when ?? "") !== true;
  }
  for (const el of own<HTMLMeterElement>(section, "[data-meter]")) {
    const v = get(body, el.dataset.meter ?? "");
    el.value = typeof v === "number" ? v : 0;
  }
  for (const host of own<HTMLElement>(section, "[data-group-host]")) {
    setGroup(host, get(body, "data.condition.group"), get(body, "data.is_day"));
  }
  for (const host of own<HTMLElement>(section, "[data-level-host]")) {
    const level = get(body, "data.level");
    host.dataset.level = typeof level === "string" ? level : "";
  }
  let rows = -1;
  for (const list of own<HTMLElement>(section, "[data-list]")) {
    rows = Math.max(rows, fillList(list, get(body, list.dataset.list ?? "")));
  }
  section.dataset.empty = rows === 0 ? "true" : "false";
}

function setState(section: HTMLElement, state: State): void {
  section.dataset.state = state;
  section.removeAttribute("aria-busy");
}

// News signed in is the person's own: cached apart from the public read,
// and dropped once nobody is signed in on this browser.
const AUTH = document.body.dataset.auth === "in" ? "in" : "out";
const cacheKey = (name: string) =>
  name === "news" ? `${CACHE_PREFIX}${name}:${AUTH}` : CACHE_PREFIX + name;

function forgetPersonal(): void {
  if (AUTH === "in") return;
  try {
    localStorage.removeItem(`${CACHE_PREFIX}news:in`);
  } catch {
    // Storage unavailable: nothing was kept.
  }
}

function readCache(name: string): Json | null {
  try {
    const raw = localStorage.getItem(cacheKey(name));
    if (!raw) return null;
    const saved = JSON.parse(raw) as { at?: number; body?: Json };
    if (
      typeof saved.at !== "number" ||
      Date.now() - saved.at > CACHE_MAX_AGE_MS
    ) {
      return null;
    }
    return saved.body ?? null;
  } catch {
    return null;
  }
}

function writeCache(name: string, body: Json): void {
  try {
    localStorage.setItem(
      cacheKey(name),
      JSON.stringify({ at: Date.now(), body }),
    );
  } catch {
    // Private mode or full storage: the screen still works, uncached.
  }
}

const listeners: ((name: string, body: Json) => void)[] = [];

async function refresh(section: HTMLElement): Promise<void> {
  const name = section.dataset.widget ?? "";
  const src = section.dataset.src;
  if (!src) return;
  const had =
    section.dataset.state === "ready" || section.dataset.state === "stale";
  try {
    const r = await fetch(src, {
      headers: { accept: "application/json" },
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    });
    const body = (r.ok ? await r.json() : null) as Json;
    if (get(body, "status") === "ok") {
      render(section, body);
      setState(section, "ready");
      writeCache(name, body);
      for (const l of listeners) l(name, body);
      return;
    }
  } catch {
    // Offline, timed out or unreadable: handled below.
  }
  setState(section, had ? "stale" : "unavailable");
}

function startClock(root: ParentNode): void {
  const clock = root.querySelector<HTMLElement>("[data-clock]");
  const date = root.querySelector<HTMLElement>("[data-date]");
  const tick = () => {
    const now = new Date();
    if (clock) {
      clock.textContent = now.toLocaleTimeString("en-GB", {
        hour: "2-digit",
        minute: "2-digit",
      });
    }
    if (date) {
      date.textContent = now.toLocaleDateString("en-GB", {
        weekday: "long",
        day: "numeric",
        month: "long",
      });
    }
  };
  tick();
  setInterval(tick, 15_000);
  const note = root.querySelector<HTMLElement>("[data-zone-note]");
  if (note) {
    listeners.push((name, body) => {
      if (name !== "weather") return;
      const offset = get(body, "time.utc_offset_seconds");
      const label = get(body, "time.label");
      const mine = -new Date().getTimezoneOffset() * 60;
      const differs = typeof offset === "number" && offset !== mine;
      note.hidden = !differs;
      note.textContent = differs ? `Weather times are in ${text(label)}.` : "";
    });
  }
}

async function wakeLock(): Promise<void> {
  try {
    await navigator.wakeLock?.request("screen");
  } catch {
    // Not allowed (battery saver, no permission): the wall still works.
  }
}

forgetPersonal();
const grid = document.querySelector<HTMLElement>("[data-widgets]");
// On the household dashboard the widgets are for signed-in people only.
const active =
  grid !== null &&
  (grid.dataset.widgets === "wall" || document.body.dataset.auth === "in");

if (grid && active) {
  const holder = document.querySelector<HTMLElement>("[data-refresh-seconds]");
  const seconds = Number(holder?.dataset.refreshSeconds);
  const every = Number.isFinite(seconds) && seconds >= 60 ? seconds : 300;
  startClock(grid);

  const sections = [
    ...grid.querySelectorAll<HTMLElement>("[data-widget][data-src]"),
  ];
  for (const s of sections) {
    const cached = readCache(s.dataset.widget ?? "");
    if (cached) {
      render(s, cached);
      setState(s, "ready");
      for (const l of listeners) l(s.dataset.widget ?? "", cached);
    }
  }
  const all = () => sections.forEach((s) => void refresh(s));
  all();
  setInterval(all, every * 1000);
  window.addEventListener("online", all);

  if (grid.dataset.widgets === "wall") {
    void wakeLock();
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") {
        void wakeLock();
        all();
      }
    });
  }
}
