// The app pages' island script (mukoko-home#30, decision H1): /dashboard
// and /dashboard/weather. Astro bundles it to a file under /_assets/,
// allowed by `script-src 'self'`; nothing is inline. It talks to nothing
// but this app's own BFF (`connect-src 'self'`), never a provider or an AI
// service.
//
// - Fills each widget from its BFF route (`data-src`) and re-reads it every
//   five minutes. The located ones use the household's place: the one
//   chosen (here or on the wall's settings), else the request's own.
// - Tints the header plate (and the week's bars) by the weather's sky.
// - On the weather page: the place switcher, and the link to the full
//   mukoko weather page for the place.
// - Keeps each widget's last good answer, shown at once on the next visit
//   and when the network is gone. Does nothing for a signed-out visitor.
import {
  forgetPersonal,
  getJson,
  paintFromCache,
  refresh,
  type Listener,
} from "./lib/fetch";
import { wirePlaceSearch } from "./lib/places";
import { get, setState } from "./lib/render";
import {
  loadSettings,
  marketsQuery,
  pointQuery,
  saveSettings,
  type Place,
} from "./lib/settings";

const REFRESH_MS = 5 * 60 * 1000;
const WEATHER_SITE = "https://weather.mukoko.com/";

forgetPersonal();
const root = document.querySelector<HTMLElement>("[data-widgets]");
const signedIn = document.body.dataset.auth === "in";

if (root && signedIn) {
  const settings = loadSettings();
  let place: Place | null = settings.location;
  const $ = <E extends HTMLElement>(s: string) =>
    root.querySelector<E>(s) ?? undefined;
  const placeName = $("[data-place-name]");
  const placeNote = $("[data-place-note]");
  const today = $("[data-today]");
  const link = $<HTMLAnchorElement>("a[data-weather-link]");
  const dialog = $<HTMLDialogElement>("dialog[data-places]");

  if (today) {
    today.textContent = new Date().toLocaleDateString("en-GB", {
      weekday: "long",
      day: "numeric",
      month: "long",
    });
  }

  const listeners: Listener[] = [
    (name, body) => {
      if (name !== "weather") return;
      const sky = get(body, "data.sky");
      if (typeof sky === "string" && /^[a-z-]+$/.test(sky)) {
        root.dataset.sky = sky;
        for (const h of root.querySelectorAll<HTMLElement>("[data-sky-host]")) {
          h.dataset.sky = sky;
        }
      }
    },
  ];
  const sections = [
    ...root.querySelectorAll<HTMLElement>("[data-widget][data-src]"),
  ];
  const query = (s: HTMLElement) => {
    if (s.dataset.located !== undefined && place) return pointQuery(place);
    if (s.dataset.widget === "markets") return marketsQuery(settings, place);
    return "";
  };
  const all = () =>
    sections.forEach((s) => void refresh(s, listeners, query(s)));

  /**
   * The place's name, and its full mukoko weather page when it has one.
   * Each call supersedes the one before: a slower, earlier answer (the
   * place before the user changed it) never paints over the current one.
   */
  let described = 0;
  const describe = async () => {
    const run = ++described;
    const current = () => run === described;
    if (link) link.hidden = true;
    if (placeName) placeName.textContent = place?.name ?? "Your place";
    if (placeNote) {
      placeNote.textContent = place
        ? "Chosen place"
        : "Located from the network";
    }
    let point = place;
    if (!point) {
      const own = await getJson("/api/location");
      if (!current()) return;
      const lat = get(own ?? undefined, "location.lat");
      const lon = get(own ?? undefined, "location.lon");
      const name = get(own ?? undefined, "data.name");
      if (placeName && typeof name === "string") placeName.textContent = name;
      if (get(own ?? undefined, "data.default") === true && placeNote) {
        placeNote.textContent = "Default place. Choose yours.";
      }
      if (typeof lat === "number" && typeof lon === "number") {
        point = { lat, lon, name: null, country: null, source: "request" };
      }
    }
    if (!link || !point) return;
    const named = await getJson(`/api/location?${pointQuery(point)}`);
    if (!current()) return;
    const url = get(named ?? undefined, "data.weather_url");
    if (typeof url === "string" && url.startsWith(WEATHER_SITE)) {
      link.href = url;
      link.hidden = false;
    }
  };

  // Another place's cached weather shows as the last update, not current.
  paintFromCache(sections, listeners, query);
  void describe();
  all();
  setInterval(all, REFRESH_MS);
  window.addEventListener("online", all);

  const moved = () => {
    for (const s of sections) {
      if (s.dataset.located !== undefined) setState(s, "loading");
    }
    void describe();
    all();
  };
  if (dialog) {
    wirePlaceSearch(dialog, {
      onChoose: (chosen) => {
        place = chosen;
        settings.location = chosen;
        saveSettings(settings);
        moved();
        dialog.close();
      },
      onAuto: () => {
        place = null;
        settings.location = null;
        saveSettings(settings);
        moved();
        dialog.close();
      },
    });
    for (const b of root.querySelectorAll("[data-open-places]")) {
      b.addEventListener("click", () => {
        const current = dialog.querySelector("[data-place-current]");
        if (current) {
          current.textContent = place?.name ?? "this screen's own location";
        }
        dialog.showModal();
      });
    }
  }
}
