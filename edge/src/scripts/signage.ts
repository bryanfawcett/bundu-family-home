// The signage's island script (mukoko-home#30, decision H1): the only
// script /signage ships. Astro bundles it to a file under /_assets/,
// allowed by `script-src 'self'`; nothing is inline. It talks to nothing
// but this app's own BFF (`connect-src 'self'`): never a provider, never an
// AI service.
//
// - The clock and the date, from this screen's own time, 12 or 24 hours.
// - Where the screen is: a place chosen in settings (kept); else this
//   browser's geolocation when it may ask; meanwhile, and when it may not,
//   the request's own location (the Worker reads `request.cf`); else Harare,
//   shown but never kept.
// - The weather and five days for that place, the news rotating through its
//   regions every 15 s, and the markets ticker. Each keeps its last good
//   answer, so the wall shows the last update when the network goes.
// - The settings sheet on S (a native <dialog>; Escape closes it),
//   fullscreen on F, the screen kept awake, the pointer hidden when idle.
import {
  forgetPersonal,
  getJson,
  paintFromCache,
  refresh,
  type Listener,
} from "./lib/fetch";
import { wirePlaceSearch } from "./lib/places";
import { fillList, get, setState, text, type Json } from "./lib/render";
import {
  SHIFT_EVERY_MS,
  SHIFT_POSITIONS,
  clockMinutes,
  greeting,
  isNight,
  minutesAt,
} from "./lib/wall";
import {
  loadSettings,
  marketsQuery,
  pointQuery,
  saveSettings,
  type Place,
  type Settings,
} from "./lib/settings";

const ROTATE_MS = 15_000;
const IDLE_MS = 4_000;
const GPS_TIMEOUT_MS = 15_000;

const root = document.querySelector<HTMLElement>("[data-signage]");

const PLACE_NOTES: Record<Place["source"], string> = {
  manual: "Chosen in settings",
  gps: "This screen's location",
  request: "Located from the network",
  default: "Default location. Open settings to choose yours.",
};

/**
 * The place the BFF located (the request's own, or its default). Only what
 * it said: a missing name or country stays missing rather than borrowing
 * the default's. Null when it gave no point.
 */
function placeFrom(body: Json | null): Place | null {
  const lat = get(body ?? undefined, "location.lat");
  const lon = get(body ?? undefined, "location.lon");
  const name = get(body ?? undefined, "data.name");
  const country = get(body ?? undefined, "data.country");
  const source = get(body ?? undefined, "data.source");
  if (typeof lat !== "number" || typeof lon !== "number") return null;
  return {
    lat,
    lon,
    name: typeof name === "string" ? name : null,
    country: typeof country === "string" ? country : null,
    source: source === "default" ? "default" : "request",
  };
}

/** The browser's own fix, only when it may ask (never blocks the wall). */
async function gpsFix(): Promise<GeolocationCoordinates | null> {
  if (!("geolocation" in navigator)) return null;
  try {
    const p = await navigator.permissions?.query({ name: "geolocation" });
    if (p?.state === "denied") return null;
  } catch {
    // No Permissions API: ask; a TV that never answers times out.
  }
  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve(pos.coords),
      () => resolve(null),
      { timeout: GPS_TIMEOUT_MS, maximumAge: 10 * 60 * 1000 },
    );
  });
}

function startClock(
  el: HTMLElement,
  settings: () => Settings,
  onMinute: () => void,
  name: string,
): () => void {
  const hello = el.querySelector<HTMLElement>("[data-greeting]");
  const hm = el.querySelector<HTMLElement>("[data-clock-hm]");
  const ampm = el.querySelector<HTMLElement>("[data-clock-ampm]");
  const date = el.querySelector<HTMLElement>("[data-date]");
  const time = el.querySelector<HTMLTimeElement>("time[data-clock]");
  const tick = () => {
    const now = new Date();
    const h12 = settings().clock === "12h";
    const parts = new Intl.DateTimeFormat("en-GB", {
      hour: h12 ? "numeric" : "2-digit",
      minute: "2-digit",
      hour12: h12,
    }).formatToParts(now);
    const hour = parts.find((p) => p.type === "hour")?.value ?? "";
    const minute = parts.find((p) => p.type === "minute")?.value ?? "";
    const period = parts.find((p) => p.type === "dayPeriod")?.value ?? "";
    if (hm) hm.textContent = `${hour}:${minute}`;
    if (ampm) ampm.textContent = h12 ? period.toUpperCase() : "";
    if (time) time.dateTime = now.toISOString();
    if (hello) hello.textContent = greeting(now.getHours(), name);
    onMinute();
    if (date) {
      date.textContent = now.toLocaleDateString("en-GB", {
        weekday: "long",
        day: "numeric",
        month: "long",
      });
    }
  };
  tick();
  // On the minute, then every minute.
  const toNext = 60_000 - (Date.now() % 60_000);
  setTimeout(() => {
    tick();
    setInterval(tick, 60_000);
  }, toNext);
  return tick;
}

/** The news: one region at a time, with its name, every 15 s. */
function newsRotator(section: HTMLElement) {
  const list = section.querySelector<HTMLElement>("[data-region-list]");
  const label = section.querySelector<HTMLElement>("[data-region-label]");
  const code = section.querySelector<HTMLElement>("[data-region-code]");
  let regions: Json[] = [];
  let i = 0;
  const show = () => {
    const r = regions[i % Math.max(regions.length, 1)];
    if (!list || r === undefined) return;
    const n = fillList(list, get(r, "articles"));
    section.dataset.empty = n === 0 ? "true" : "false";
    if (label) label.textContent = text(get(r, "label"));
    if (code) {
      const c = get(r, "code");
      code.textContent = typeof c === "string" ? c : "";
      code.hidden = typeof c !== "string";
    }
  };
  setInterval(() => {
    if (regions.length > 1) {
      i = (i + 1) % regions.length;
      show();
    }
  }, ROTATE_MS);
  return (body: Json) => {
    const r = get(body, "data.regions");
    regions = Array.isArray(r) ? r : [];
    if (i >= regions.length) i = 0;
    section.dataset.empty = regions.length === 0 ? "true" : "false";
    show();
  };
}

/** The ticker scrolls only when its items do not fit, with a copy to loop. */
function tickerFit(ticker: HTMLElement): void {
  const track = ticker.querySelector<HTMLElement>("[data-ticker-track]");
  if (!track) return;
  ticker.querySelector("[data-ticker-copy]")?.remove();
  ticker.dataset.scroll = "false";
  const fits = track.scrollWidth <= ticker.clientWidth;
  if (fits) return;
  const copy = track.cloneNode(true) as HTMLElement;
  copy.removeAttribute("data-ticker-track");
  copy.setAttribute("data-ticker-copy", "");
  copy.setAttribute("aria-hidden", "true");
  for (const el of copy.querySelectorAll("[id]")) el.removeAttribute("id");
  for (const el of copy.querySelectorAll("[aria-labelledby]")) {
    el.removeAttribute("aria-labelledby");
  }
  track.after(copy);
  ticker.dataset.scroll = "true";
}

/** Under reduced motion an overflowing ticker swaps pages instead. */
function tickerPages(ticker: HTMLElement): void {
  ticker.dataset.page = "markets";
  setInterval(() => {
    if (ticker.dataset.scroll !== "true") return;
    ticker.dataset.page =
      ticker.dataset.page === "markets" ? "rates" : "markets";
  }, ROTATE_MS);
}

async function wakeLock(): Promise<void> {
  try {
    await navigator.wakeLock?.request("screen");
  } catch {
    // Not allowed (battery saver, no permission): the wall still works.
  }
}

function toggleFullscreen(): void {
  if (document.fullscreenElement) void document.exitFullscreen();
  else void document.documentElement.requestFullscreen?.().catch(() => {});
}

if (root) {
  forgetPersonal();
  let settings = loadSettings();
  const holder = root.dataset.refreshSeconds;
  const seconds = Number(holder);
  const every =
    (Number.isFinite(seconds) && seconds >= 60 ? seconds : 300) * 1000;

  const $ = <E extends HTMLElement>(sel: string) =>
    root.querySelector<E>(sel) ?? undefined;
  const sections = [
    ...root.querySelectorAll<HTMLElement>("[data-widget][data-src]"),
  ];
  const located = sections.filter((s) => s.dataset.located !== undefined);
  const news = $("[data-widget='news']");
  const ticker = $("[data-ticker]");
  const placeName = $("[data-place-name]");
  const placeNote = $("[data-place-note]");
  const dialog = $<HTMLDialogElement>("dialog[data-settings]");

  const listeners: Listener[] = [];
  const onNews = news ? newsRotator(news) : null;
  listeners.push((name, body) => {
    if (name === "news") onNews?.(body);
    if ((name === "markets" || name === "rates") && ticker) tickerFit(ticker);
  });

  // What shows: the settings' choices, by data attribute (CSS hides).
  const applyShow = () => {
    for (const k of ["weather", "news", "markets"] as const) {
      root.dataset[`show${k[0].toUpperCase()}${k.slice(1)}`] = String(
        settings.show[k],
      );
    }
  };
  applyShow();
  // The sky, night mode and the burn-in shift.
  let offset: number | null = null;
  let sun: { rise: number | null; set: number | null } = {
    rise: null,
    set: null,
  };
  const html = document.documentElement;
  const applyNight = () => {
    const at =
      offset === null
        ? new Date().getHours() * 60 + new Date().getMinutes()
        : minutesAt(Date.now(), offset);
    const night = isNight(settings.night, at, sun.rise, sun.set);
    root.dataset.night = String(night);
    // Night is always dark and warm, whatever the room's theme.
    if (night) html.dataset.theme = "dark";
    else if (html.dataset.theme === "dark") delete html.dataset.theme;
  };
  listeners.push((name, body) => {
    if (name !== "weather") return;
    const sky = get(body, "data.sky");
    if (typeof sky === "string" && /^[a-z-]+$/.test(sky)) {
      root.dataset.sky = sky;
    }
    const o = get(body, "time.utc_offset_seconds");
    offset = typeof o === "number" ? o : null;
    sun = {
      rise: clockMinutes(get(body, "data.today.sunrise")),
      set: clockMinutes(get(body, "data.today.sunset")),
    };
    applyNight();
  });
  let shift = 0;
  setInterval(() => {
    shift = (shift + 1) % SHIFT_POSITIONS;
    root.dataset.shift = String(shift);
  }, SHIFT_EVERY_MS);
  const tickClock = startClock(
    $("[data-wall-clock]") ?? root,
    () => settings,
    applyNight,
    root.dataset.name ?? "",
  );

  let place: Place = {
    lat: -17.83,
    lon: 31.05,
    name: "Harare",
    country: "ZW",
    source: "default",
  };
  const showPlace = () => {
    if (placeName) placeName.textContent = place.name ?? "This location";
    if (placeNote) placeNote.textContent = PLACE_NOTES[place.source];
    root.dataset.placeSource = place.source;
  };
  const queryFor = (s: HTMLElement) => {
    if (s.dataset.located !== undefined) return pointQuery(place);
    if (s.dataset.widget === "markets") return marketsQuery(settings, place);
    return "";
  };
  const refreshAll = (only?: HTMLElement[]) =>
    (only ?? sections).forEach((s) => void refresh(s, listeners, queryFor(s)));
  const setPlace = (p: Place) => {
    const moved = p.lat !== place.lat || p.lon !== place.lon;
    place = p;
    showPlace();
    if (moved) {
      // Another place's weather is not this one's last update.
      for (const s of located) setState(s, "loading");
      refreshAll([
        ...located,
        ...sections.filter((s) => s.dataset.widget === "markets"),
      ]);
    }
  };

  paintFromCache(sections, listeners, queryFor);
  showPlace();

  async function detect(): Promise<void> {
    if (settings.location) {
      place = settings.location;
      showPlace();
      refreshAll();
      return;
    }
    // The request's own location (or the default) first: never wait on GPS.
    const own = await getJson("/api/location");
    // Chosen in settings while the network answered: that choice wins.
    if (settings.location) return;
    place = placeFrom(own) ?? place;
    showPlace();
    refreshAll();
    const fix = await gpsFix();
    if (!fix || settings.location) return;
    const lat = Math.round(fix.latitude * 100) / 100;
    const lon = Math.round(fix.longitude * 100) / 100;
    const named = await getJson(`/api/location?lat=${lat}&lon=${lon}`);
    const name = get(named ?? undefined, "data.name");
    const country = get(named ?? undefined, "data.country");
    if (settings.location) return;
    setPlace({
      lat,
      lon,
      name: typeof name === "string" ? name : "This screen's location",
      country: typeof country === "string" ? country : place.country,
      source: "gps",
    });
  }
  void detect();
  setInterval(() => refreshAll(), every);
  window.addEventListener("online", () => {
    root.dataset.online = "true";
    refreshAll();
  });
  window.addEventListener("offline", () => {
    root.dataset.online = "false";
  });
  if (!navigator.onLine) root.dataset.online = "false";

  // ── Settings ────────────────────────────────────────────────────────
  const form = dialog?.querySelector<HTMLFormElement>("form");
  const current = dialog?.querySelector<HTMLElement>("[data-place-current]");

  const syncForm = () => {
    if (!form) return;
    for (const r of form.querySelectorAll<HTMLInputElement>(
      "input[name='clock']",
    )) {
      r.checked = r.value === settings.clock;
    }
    for (const r of form.querySelectorAll<HTMLInputElement>(
      "input[name='night']",
    )) {
      r.checked = r.value === settings.night;
    }
    const cur = form.querySelector<HTMLSelectElement>(
      "select[name='currency']",
    );
    if (cur) cur.value = settings.currency;
    for (const k of ["weather", "news", "markets"] as const) {
      const box = form.querySelector<HTMLInputElement>(
        `input[name='show-${k}']`,
      );
      if (box) box.checked = settings.show[k];
    }
    if (current) {
      current.textContent = `${place.name ?? "This location"} (${PLACE_NOTES[place.source].replace(/\..*$/, "").toLowerCase()})`;
    }
  };
  const save = () => {
    saveSettings(settings);
    applyShow();
    tickClock();
  };
  const openSettings = () => {
    if (!dialog || dialog.open) return;
    syncForm();
    dialog.showModal();
  };

  form?.addEventListener("change", (e) => {
    const t = e.target as HTMLInputElement | HTMLSelectElement;
    if (t.name === "clock") settings.clock = t.value === "24h" ? "24h" : "12h";
    else if (t.name === "night") {
      settings.night =
        t.value === "schedule" || t.value === "off" ? t.value : "auto";
      applyNight();
    } else if (t.name === "currency") {
      settings.currency = /^[A-Z]{3}$/.test(t.value) ? t.value : "";
      refreshAll(sections.filter((s) => s.dataset.widget === "markets"));
    } else if (t.name.startsWith("show-")) {
      const k = t.name.slice(5) as keyof Settings["show"];
      if (k in settings.show)
        settings.show[k] = (t as HTMLInputElement).checked;
    }
    save();
  });

  if (dialog) {
    wirePlaceSearch(dialog, {
      onChoose: (chosen) => {
        settings.location = chosen;
        save();
        setPlace(chosen);
        syncForm();
      },
      onAuto: () => {
        settings.location = null;
        save();
        void detect().then(syncForm);
      },
    });
  }
  dialog
    ?.querySelector("[data-fullscreen]")
    ?.addEventListener("click", toggleFullscreen);
  for (const b of root.querySelectorAll("[data-open-settings]")) {
    b.addEventListener("click", openSettings);
  }

  document.addEventListener("keydown", (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const typing = (e.target as HTMLElement).closest("input, select, textarea");
    if (typing) return;
    if (e.key === "s" || e.key === "S") {
      e.preventDefault();
      if (dialog?.open) dialog.close();
      else openSettings();
    } else if (e.key === "f" || e.key === "F") {
      toggleFullscreen();
    }
  });

  // ── Wall behaviour ──────────────────────────────────────────────────
  void wakeLock();
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") {
      void wakeLock();
      refreshAll();
    }
  });
  let idle: ReturnType<typeof setTimeout> | undefined;
  const wake = () => {
    root.dataset.idle = "false";
    clearTimeout(idle);
    idle = setTimeout(() => {
      root.dataset.idle = "true";
    }, IDLE_MS);
  };
  for (const ev of ["pointermove", "pointerdown", "keydown"]) {
    window.addEventListener(ev, wake, { passive: true });
  }
  wake();
  if (ticker) {
    new ResizeObserver(() => tickerFit(ticker)).observe(ticker);
    tickerPages(ticker);
  }
}
