// Filling the widgets from the BFF's display-ready JSON. Text goes in with
// textContent only; links only to news.mukoko.com. Shared by the two island
// scripts (dashboard.ts and signage.ts), so they render one way.

export type Json =
  | null
  | boolean
  | number
  | string
  | Json[]
  | { [k: string]: Json };
export type State = "loading" | "ready" | "stale" | "unavailable";

const NEWS_HOST = "https://news.mukoko.com/";

export function get(obj: Json | undefined, path: string): Json | undefined {
  let cur: Json | undefined = obj;
  for (const key of path.split(".")) {
    if (cur === null || typeof cur !== "object" || Array.isArray(cur)) {
      return undefined;
    }
    cur = cur[key];
  }
  return cur;
}

export function text(v: Json | undefined): string {
  if (v === null || v === undefined || v === "") return "–";
  if (typeof v === "number") return String(v);
  if (typeof v === "string") return v;
  return "–";
}

/** Elements of `root` that belong to it, not to a list item template. */
export function own<E extends Element>(root: Element, selector: string): E[] {
  return [...root.querySelectorAll<E>(selector)].filter(
    (el) => !el.closest("template"),
  );
}

export function setGroup(
  host: HTMLElement,
  group: Json | undefined,
  day: Json | undefined,
): void {
  host.dataset.group = typeof group === "string" ? group : "cloudy";
  host.dataset.day = day === false ? "false" : "true";
}

/** Fill one element of a list item from the item. */
function fillItem(node: ParentNode, item: Json): void {
  for (const el of node.querySelectorAll<HTMLElement>("[data-item]")) {
    const v = get(item, el.dataset.item ?? "");
    el.textContent =
      el.hasAttribute("data-optional") && (v === null || v === undefined)
        ? ""
        : text(v);
  }
  for (const el of node.querySelectorAll<HTMLElement>("[data-item-when]")) {
    const v = get(item, el.dataset.itemWhen ?? "");
    el.hidden = v === null || v === undefined || v === false || v === "";
  }
  for (const el of node.querySelectorAll<HTMLElement>("[data-item-attr]")) {
    // `data-item-attr="direction:change.direction from:range_from"`: data-*
    // hooks for CSS, from strings and whole numbers only.
    for (const pair of (el.dataset.itemAttr ?? "").split(/\s+/)) {
      const [attr, path] = pair.split(":");
      if (!attr || !/^[a-z-]+$/.test(attr)) continue;
      const v = get(item, path ?? "");
      const value =
        typeof v === "string"
          ? v
          : typeof v === "number" && Number.isInteger(v)
            ? String(v)
            : "";
      el.setAttribute(`data-${attr}`, value);
    }
  }
  for (const a of node.querySelectorAll<HTMLAnchorElement>("[data-href]")) {
    const href = get(item, a.dataset.href ?? "");
    if (typeof href === "string" && href.startsWith(NEWS_HOST)) a.href = href;
  }
  for (const host of node.querySelectorAll<HTMLElement>("[data-group-host]")) {
    setGroup(host, get(item, "group"), get(item, "is_day"));
  }
}

/** Replace a list's items with one per entry of `items`, from its template. */
export function fillList(list: HTMLElement, items: Json | undefined): number {
  const tpl = list.querySelector("template");
  // A static list: removing items while iterating is safe.
  for (const li of list.querySelectorAll(":scope > li")) li.remove();
  if (!tpl || !Array.isArray(items)) return 0;
  for (const item of items) {
    const node = tpl.content.cloneNode(true) as DocumentFragment;
    fillItem(node, item);
    list.append(node);
  }
  return items.length;
}

export function render(section: HTMLElement, body: Json): void {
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

export function setState(section: HTMLElement, state: State): void {
  section.dataset.state = state;
  section.removeAttribute("aria-busy");
}
