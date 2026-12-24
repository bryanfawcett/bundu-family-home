import { existsSync } from "node:fs";
import { join } from "node:path";
import { act, fireEvent, render, screen } from "@testing-library/react";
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
jest.mock("@/components/signage/widgets/stock-ticker-widget", () => ({
  StockTickerWidget: () => null,
}));
jest.mock("@/components/signage/widgets/exchange-rates-widget", () => ({
  ExchangeRatesWidget: () => null,
}));

const press = (key: string) =>
  fireEvent.keyDown(document.activeElement ?? document.body, { key });

beforeEach(() => {
  jest.useFakeTimers({ now: new Date(2026, 11, 24, 18) });
  act(() => {
    useSignageStore.getState().resetSettings();
    useQuestStore.setState({ done: [] });
  });
});
afterEach(() => jest.useRealTimers());

it("keeps the normal look at Christmas until someone picks a theme", () => {
  render(<SignageDashboard />);
  expect(screen.queryByText(/sleep to Christmas/)).toBeNull();
  expect(screen.queryByRole("region", { name: "Family quests" })).toBeNull();
});

it("picks a theme with the remote, and goes back", () => {
  render(<SignageDashboard />);
  fireEvent.click(screen.getByRole("button", { name: "Settings" }));
  press("ArrowDown");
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

describe("African Christmas", () => {
  beforeEach(() =>
    act(() => useSignageStore.getState().setTheme("african-christmas")),
  );

  it("finishes a quest with the remote and hangs an ornament", () => {
    render(<SignageDashboard />);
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
    expect(screen.getByRole("button", { name: "Settings" })).toHaveFocus();
  });

  it("has every picture the scene asks for", () => {
    const { container } = render(<SignageDashboard />);
    const pictures = container.innerHTML.match(/\/themes\/[\w/-]+\.webp/g)!;
    expect(pictures.length).toBeGreaterThan(20);
    for (const picture of new Set(pictures)) {
      expect(existsSync(join(process.cwd(), "public", picture))).toBe(true);
    }
  });

  it("gives OK back to settings when nobody has pressed a key", () => {
    render(<SignageDashboard />);
    press("ArrowUp");
    act(() => jest.advanceTimersByTime(SIGNAGE_CONFIG.CURSOR_HIDE_MS + 1000));
    expect(screen.getByRole("button", { name: "Settings" })).toHaveFocus();
  });

  it("puts the quests away outside the season", () => {
    jest.setSystemTime(new Date(2027, 5, 1));
    render(<SignageDashboard />);
    expect(screen.queryByRole("region", { name: "Family quests" })).toBeNull();
    expect(screen.getAllByRole("img", { name: /baobab/ })[0]).toBeVisible();
  });
});
