import { act, fireEvent, render, screen } from "@testing-library/react";
import { SignageDashboard } from "@/components/signage/signage-dashboard";
import {
  clockPlace,
  HOLD_SCREEN_MS,
  SAVER_AFTER_MS,
} from "@/lib/signage/screen-saver";
import { useSignageStore } from "@/lib/stores/signage-store";

const wakeLock = jest.fn();
jest.mock("@/lib/hooks/use-wake-lock", () => ({
  useWakeLock: (enabled: boolean) => wakeLock(enabled),
}));
jest.mock("@/lib/signage/detect-location", () => ({
  detectSignageLocation: () => Promise.resolve(),
}));
jest.mock("@/components/signage/widget-overlay", () => ({
  WidgetOverlay: () => null,
}));
jest.mock("@/lib/hooks/use-signage-data", () => ({
  useSignageWeather: () => ({
    data: { current: { temp: 32.6, code: 2, condition: "Partly cloudy" } },
  }),
}));
jest.mock("@/lib/hooks/use-family-themes", () => ({
  useFamilyTheme: () => null,
}));

type TvWindow = { ReactNativeWebView?: { postMessage: jest.Mock } };

const saver = () => screen.queryByTestId("screen-saver");
const wait = (ms: number) => act(() => jest.advanceTimersByTime(ms));
let messages: () => unknown[];

beforeEach(() => {
  jest.useFakeTimers();
  sessionStorage.clear();
  act(() => useSignageStore.getState().resetSettings());
  const postMessage = jest.fn();
  (window as TvWindow).ReactNativeWebView = { postMessage };
  messages = () =>
    postMessage.mock.calls.map(([message]) => JSON.parse(message as string));
});

afterEach(() => {
  delete (window as TvWindow).ReactNativeWebView;
  jest.useRealTimers();
});

describe("the screen saver", () => {
  it("starts once the TV has been left alone, before the TV's own", () => {
    render(<SignageDashboard />);
    wait(SAVER_AFTER_MS - 1000);
    fireEvent.keyDown(document.body, { key: "ArrowUp" });
    wait(SAVER_AFTER_MS - 1000);
    expect(saver()).toBeNull();
    wait(1000);
    expect(saver()).toBeVisible();
    expect(SAVER_AFTER_MS).toBeLessThan(5 * 60_000);
  });

  it("goes away on OK without also opening settings", () => {
    render(<SignageDashboard />);
    wait(SAVER_AFTER_MS);
    const pressed = fireEvent.keyDown(document.body, { key: "Enter" });
    expect(pressed).toBe(false);
    expect(saver()).toBeNull();
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByRole("button", { name: /settings/i })).toHaveFocus();
  });

  it("lets Back close it instead of leaving the app", () => {
    render(<SignageDashboard />);
    wait(SAVER_AFTER_MS);
    expect(messages()).toContainEqual({ type: "settings", open: true });
    fireEvent.keyDown(window, { key: "Escape" });
    expect(saver()).toBeNull();
    expect(messages()).toContainEqual({ type: "settings", open: false });
  });

  it("keeps the TV on for a while, then lets it sleep", () => {
    render(<SignageDashboard />);
    expect(wakeLock).toHaveBeenLastCalledWith(false);
    wait(SAVER_AFTER_MS);
    expect(wakeLock).toHaveBeenLastCalledWith(true);
    wait(HOLD_SCREEN_MS);
    expect(wakeLock).toHaveBeenLastCalledWith(false);
    expect(saver()).toBeVisible();
  });

  it("carries on, and keeps count, when the display reloads itself", () => {
    const { unmount } = render(<SignageDashboard />);
    wait(SAVER_AFTER_MS + HOLD_SCREEN_MS / 2);
    unmount();
    render(<SignageDashboard />);
    expect(saver()).toBeVisible();
    expect(wakeLock).toHaveBeenLastCalledWith(true);
    wait(HOLD_SCREEN_MS / 2);
    expect(wakeLock).toHaveBeenLastCalledWith(false);
  });

  it("can be turned off, and stays off in a browser until turned on", () => {
    act(() => useSignageStore.getState().setScreenSaver(false));
    const { unmount } = render(<SignageDashboard />);
    wait(SAVER_AFTER_MS * 2);
    expect(saver()).toBeNull();
    unmount();

    delete (window as TvWindow).ReactNativeWebView;
    act(() => useSignageStore.getState().resetSettings());
    render(<SignageDashboard />);
    wait(SAVER_AFTER_MS * 2);
    expect(saver()).toBeNull();
    act(() => useSignageStore.getState().setScreenSaver(true));
    wait(SAVER_AFTER_MS);
    expect(saver()).toBeVisible();
  });

  it("borrows the savanna for the normal look, without the Christmas tree", () => {
    const { unmount } = render(<SignageDashboard />);
    wait(SAVER_AFTER_MS);
    expect(saver()).toHaveAttribute("data-theme", "african-christmas");
    expect(screen.queryByRole("img", { name: /baobab/i })).toBeNull();
    unmount();

    act(() => useSignageStore.getState().setTheme("african-christmas"));
    render(<SignageDashboard />);
    expect(screen.getByRole("img", { name: /baobab/i })).toBeInTheDocument();
  });

  it("shows the half of the day, and the weather apart from the place", () => {
    jest.setSystemTime(new Date(2026, 11, 24, 18, 29));
    act(() =>
      useSignageStore.setState({
        weatherLocation: { lat: 1.35, lon: 103.82, name: "Singapore" },
      }),
    );
    render(<SignageDashboard />);
    wait(SAVER_AFTER_MS);
    expect(screen.getByText("PM")).toBeVisible();
    const weather = screen.getByText("33°").parentElement;
    expect(weather).toHaveTextContent("33°Partly cloudy");
    expect(weather?.querySelector("svg")).toBeInTheDocument();
    expect(screen.getByText("Singapore")).toBeVisible();

    act(() => useSignageStore.setState({ clockFormat: "24h" }));
    expect(screen.queryByText("PM")).toBeNull();
  });

  it("moves the clock every minute", () => {
    const place = (minute: number) =>
      clockPlace(new Date(2026, 11, 24, 20, minute));
    expect(new Set([0, 1, 2, 3].map(place)).size).toBe(4);
  });
});
