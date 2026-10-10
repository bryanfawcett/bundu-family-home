// The place search (src/components/mzizi/n7-shell/PlaceSearch.astro): find
// a place by name through this app's BFF, choose one, or go back to the
// screen's own location. Shared by the wall's settings and the weather
// page's place switcher, so both choose a place one way.
import { getJson } from "./fetch";
import { fillList, get } from "./render";
import type { Place } from "./settings";

export interface PlaceSearchHooks {
  /** A place was chosen from the results. */
  onChoose: (p: Place) => void;
  /** "Use this screen's location": forget the choice and detect again. */
  onAuto: () => void;
}

/** Wire one place-search fieldset. Returns `setStatus` for the caller. */
export function wirePlaceSearch(
  root: ParentNode,
  hooks: PlaceSearchHooks,
): (message: string) => void {
  const results = root.querySelector<HTMLElement>("[data-place-results]");
  const input = root.querySelector<HTMLInputElement>("[data-place-q]");
  const status = root.querySelector<HTMLElement>("[data-place-status]");
  const say = (m: string) => {
    if (status) status.textContent = m;
  };

  const search = async () => {
    const q = input?.value.trim() ?? "";
    if (!results) return;
    if (q.length < 2) {
      say("Type at least two letters of a place.");
      return;
    }
    say("Searching…");
    const body = await getJson(`/api/places/search?q=${encodeURIComponent(q)}`);
    const found = get(body ?? undefined, "data.places");
    const n = fillList(results, Array.isArray(found) ? found : []);
    say(
      get(body ?? undefined, "status") !== "ok"
        ? "Search is not available right now. Try again soon."
        : n === 0
          ? `No places found for “${q}”.`
          : `${n} ${n === 1 ? "place" : "places"} found.`,
    );
  };
  root
    .querySelector("[data-place-search]")
    ?.addEventListener("click", () => void search());
  input?.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      void search();
    }
  });
  results?.addEventListener("click", (e) => {
    const li = (e.target as HTMLElement).closest("li");
    if (!li || !results.contains(li)) return;
    const num = (k: string) =>
      Number(li.querySelector<HTMLElement>(`[data-item='${k}']`)?.textContent);
    const lat = num("lat");
    const lon = num("lon");
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) return;
    const chosen: Place = {
      lat,
      lon,
      name: li.querySelector("[data-item='name']")?.textContent ?? null,
      country:
        li
          .querySelector("[data-item='country']")
          ?.textContent?.match(/^[A-Z]{2}$/)?.[0] ?? null,
      source: "manual",
    };
    hooks.onChoose(chosen);
    say(`Showing ${chosen.name ?? "that place"}.`);
  });
  root.querySelector("[data-place-auto]")?.addEventListener("click", () => {
    say("Finding this screen's location…");
    hooks.onAuto();
  });
  return say;
}
