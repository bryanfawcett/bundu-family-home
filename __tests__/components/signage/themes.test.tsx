import { existsSync } from "node:fs";
import { join } from "node:path";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { Providers } from "@/app/providers";
import { SignageDashboard } from "@/components/signage/signage-dashboard";
import { SIGNAGE_CONFIG } from "@/lib/config/constants";
import { questsFor } from "@/lib/christmas";
import { useQuestStore } from "@/lib/stores/quest-store";
import { useSignageStore } from "@/lib/stores/signage-store";
import { knownTheme } from "@/lib/themes";

jest.mock("@/lib/hooks/use-wake-lock", () => ({ useWakeLock: () => {} }));
jest.mock("@/lib/signage/detect-location", () => ({
  detectSignageLocation: () => Promise.resolve(),
}));
jest.mock("@/components/signage/widgets/news-widget", () => ({
  NewsWidget: () => null,
}));
jest.mock("@/components/signage/widgets/weather-widget", () => ({
  WeatherWidget: () => null,
}));

type TvWindow = { ReactNativeWebView?: { postMessage: jest.Mock } };

const press = (key: string) =>
  fireEvent.keyDown(document.activeElement ?? document.body, { key });

beforeEach(() => {
  jest.useFakeTimers({ now: new Date(2026, 11, 24, 18) });
  act(() => {
    useSignageStore.getState().resetSettings();
    useQuestStore.setState({ done: [] });
  });
});
afterEach(() => {
  jest.useRealTimers();
  delete (window as TvWindow).ReactNativeWebView;
});

it("keeps the normal look at Christmas until someone picks a theme", () => {
  render(<SignageDashboard />, { wrapper: Providers });
  expect(screen.queryByText(/sleep to Christmas/)).toBeNull();
  expect(screen.queryByRole("region", { name: "Family quests" })).toBeNull();
});

it("picks a theme with the remote, and goes back", () => {
  (window as TvWindow).ReactNativeWebView = { postMessage: jest.fn() };
  render(<SignageDashboard />, { wrapper: Providers });
  fireEvent.click(screen.getByRole("button", { name: "Settings" }));
  press("ArrowRight");
  expect(document.activeElement).toHaveTextContent("Mzizi");
  press("ArrowRight");
  expect(document.activeElement).toHaveTextContent("African Christmas");
  fireEvent.click(document.activeElement!);
  expect(screen.getByText("1 sleep to Christmas")).toBeVisible();
  press("ArrowLeft");
  fireEvent.click(document.activeElement!);
  expect(screen.queryByText("1 sleep to Christmas")).toBeNull();
});

it("remembers the theme, and drops one it doesn't have", async () => {
  act(() => useSignageStore.getState().setTheme("african-christmas"));
  const saved = localStorage.getItem("bundu-signage-settings")!;
  expect(JSON.parse(saved).state.theme).toBe("african-christmas");

  localStorage.setItem(
    "bundu-signage-settings",
    saved.replace("african-christmas", "long-gone"),
  );
  await act(() => useSignageStore.persist.rehydrate());
  expect(useSignageStore.getState().theme).toBe("mzizi");
  expect(knownTheme(undefined)).toBe("mzizi");
});

const PLACE = { name: "Harare", lat: -17.83, lon: 31.05, source: "manual" };
const HOURS = { dawn: 3, day: 10, dusk: 16, night: 22 } as const;

describe.each(["african-christmas", "northern-christmas", "new-year"] as const)(
  "%s",
  (theme) => {
    it.each(["dawn", "day", "dusk", "night"] as const)(
      "has every picture it asks for at %s",
      (light) => {
        jest.setSystemTime(Date.UTC(2026, 11, 24, HOURS[light], 25));
        act(() => {
          useSignageStore.getState().setTheme(theme);
          useSignageStore.getState().setWeatherLocation({ ...PLACE } as never);
        });
        const { container } = render(<SignageDashboard />, {
          wrapper: Providers,
        });
        expect(container.querySelector("[data-theme]")).toHaveAttribute(
          "data-light",
          light,
        );
        const pictures = container.innerHTML.match(/\/themes\/[\w/-]+\.webp/g)!;
        expect(pictures.length).toBeGreaterThan(20);
        for (const picture of new Set(pictures)) {
          expect(existsSync(join(process.cwd(), "public", picture))).toBe(true);
        }
      },
    );
  },
);

it("fades to the next light, then lets the old scene go", () => {
  jest.setSystemTime(Date.UTC(2026, 11, 24, 15, 0));
  act(() => {
    useSignageStore.getState().setTheme("african-christmas");
    useSignageStore.getState().setWeatherLocation({ ...PLACE } as never);
  });
  const { container } = render(<SignageDashboard />, { wrapper: Providers });
  const scenes = () =>
    Array.from(
      container.querySelectorAll<HTMLElement>("div:not([data-theme])"),
    ).filter((one) => one.dataset.light);
  expect(scenes().map((one) => one.dataset.light)).toEqual(["day"]);

  jest.setSystemTime(Date.UTC(2026, 11, 24, 16, 25));
  act(() => jest.advanceTimersByTime(1000));
  expect(scenes().map((one) => one.dataset.light)).toEqual(["day", "dusk"]);
  // A twinkling star ends nothing; the fade itself does.
  fireEvent.animationEnd(scenes()[1].querySelector("span")!);
  expect(scenes()).toHaveLength(2);
  fireEvent.animationEnd(scenes()[1]);
  expect(scenes().map((one) => one.dataset.light)).toEqual(["dusk"]);
});

it("counts the sleeps in the northern theme, without the baobab's quests", () => {
  act(() => useSignageStore.getState().setTheme("northern-christmas"));
  render(<SignageDashboard />, { wrapper: Providers });
  expect(screen.getByText("1 sleep to Christmas")).toBeVisible();
  expect(screen.queryByRole("region", { name: "Family quests" })).toBeNull();
});

it("counts down to midnight, then wishes everyone a happy New Year", () => {
  jest.setSystemTime(new Date(2026, 11, 31, 23, 59, 58));
  act(() => useSignageStore.getState().setTheme("new-year"));
  render(<SignageDashboard />, { wrapper: Providers });
  // Upright and wide screens each have their own place for the countdown.
  expect(screen.getAllByText("1 sleep to 2027")).toHaveLength(2);
  expect(screen.getAllByText("2")).toHaveLength(2);
  expect(screen.getAllByTestId("firework")).toHaveLength(2);
  act(() => jest.advanceTimersByTime(3000));
  expect(screen.getAllByText("Happy New Year")).toHaveLength(2);
  expect(screen.getAllByText("Goredzva rakanaka")).toHaveLength(2);
  expect(screen.queryByText("1 sleep to 2027")).toBeNull();
  expect(screen.getAllByTestId("firework").length).toBeGreaterThan(2);
});

describe("African Christmas", () => {
  beforeEach(() =>
    act(() => useSignageStore.getState().setTheme("african-christmas")),
  );

  it("finishes a quest with the remote and hangs an ornament", () => {
    render(<SignageDashboard />, { wrapper: Providers });
    const last = questsFor("2026-12-24")[2];
    press("ArrowUp");
    const quest = screen.getByRole("button", { name: new RegExp(last.title) });
    expect(quest).toHaveFocus();
    fireEvent.click(quest);
    expect(quest).toHaveAttribute("aria-pressed", "true");
    expect(
      // Upright and wide screens each have their own place for the tree.
      screen.getAllByRole("img", {
        name: "Family baobab with 1 of 24 ornaments",
      })[0],
    ).toBeVisible();
    press("ArrowDown");
    expect(screen.getByRole("link", { name: "Settings" })).toHaveFocus();
  });

  it("gives OK back to settings when nobody has pressed a key", () => {
    render(<SignageDashboard />, { wrapper: Providers });
    press("ArrowUp");
    act(() => jest.advanceTimersByTime(SIGNAGE_CONFIG.CURSOR_HIDE_MS + 1000));
    expect(screen.getByRole("link", { name: "Settings" })).toHaveFocus();
  });

  it("puts the quests away outside the season", () => {
    jest.setSystemTime(new Date(2027, 5, 1));
    render(<SignageDashboard />, { wrapper: Providers });
    expect(screen.queryByRole("region", { name: "Family quests" })).toBeNull();
    expect(screen.getAllByRole("img", { name: /baobab/ })[0]).toBeVisible();
  });
});
