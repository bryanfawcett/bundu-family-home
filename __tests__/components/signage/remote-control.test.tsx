import { act, fireEvent, render, screen } from "@testing-library/react";
import { Providers } from "@/app/providers";
import { SignageDashboard } from "@/components/signage/signage-dashboard";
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

type TvWindow = { ReactNativeWebView?: { postMessage: jest.Mock } };

/** A remote sends its key to whatever holds the focus. */
const press = (key: string) =>
  fireEvent.keyDown(document.activeElement ?? document.body, { key });
const focused = () => document.activeElement;

function openSettings() {
  render(<SignageDashboard />, { wrapper: Providers });
  fireEvent.click(screen.getByRole("button", { name: /settings/i }));
}

beforeEach(() => {
  act(() => useSignageStore.getState().resetSettings());
  wakeLock.mockClear();
  delete (window as TvWindow).ReactNativeWebView;
});

describe("using the display with a remote", () => {
  it("holds the focus on the settings button, so OK opens settings", () => {
    render(<SignageDashboard />, { wrapper: Providers });
    const button = screen.getByRole("button", { name: "Settings" });
    expect(button).toHaveFocus();
    fireEvent.click(button);
    expect(screen.getByRole("dialog", { name: "Settings" })).toBeVisible();
    expect(screen.getByRole("button", { name: "Close" })).toHaveFocus();
  });

  it("reaches every control with the arrow keys alone", () => {
    openSettings();
    const dialog = screen.getByRole("dialog");
    const reached = new Set<Element | null>([focused()]);
    for (let i = 0; i < 20; i += 1) {
      const start = focused();
      for (let at = null; at !== focused();) {
        at = focused();
        press("ArrowRight");
        reached.add(focused());
      }
      if (start instanceof HTMLElement) act(() => start.focus());
      press("ArrowDown");
      reached.add(focused());
    }
    // The weather box needs its text cursor at the end before moving right.
    const box = screen.getByLabelText("Weather location");
    act(() => box.focus());
    press("ArrowRight");
    reached.add(focused());

    for (const control of dialog.querySelectorAll("button, input, a")) {
      expect(reached).toContain(control);
    }
  });

  it("stops at the last control and comes back up", () => {
    openSettings();
    for (let i = 0; i < 20; i += 1) press("ArrowDown");
    expect(focused()).toHaveTextContent("Sign out of this family");
    press("ArrowUp");
    expect(focused()).not.toHaveTextContent("Sign out of this family");
    for (let i = 0; i < 20; i += 1) press("ArrowUp");
    expect(focused()).toHaveTextContent("Close");
  });

  it("lands on the chosen clock format", () => {
    act(() => useSignageStore.getState().setClockFormat("24h"));
    openSettings();
    press("ArrowDown");
    press("ArrowDown");
    press("ArrowDown");
    expect(focused()).toHaveTextContent("24h");
    press("ArrowLeft");
    expect(focused()).toHaveTextContent("12h");
  });

  it("gives the focus back to a remote that lost it", () => {
    render(<SignageDashboard />, { wrapper: Providers });
    act(() => (focused() as HTMLElement).blur());
    press("ArrowDown");
    expect(screen.getByRole("button", { name: "Settings" })).toHaveFocus();
    act(() => (focused() as HTMLElement).blur());
    press("Enter");
    expect(screen.getByRole("dialog", { name: "Settings" })).toBeVisible();
  });

  it("says so when a place can't be found", async () => {
    const realFetch = global.fetch;
    global.fetch = jest.fn().mockResolvedValue({ json: async () => [] });
    openSettings();
    const box = screen.getByLabelText("Weather location");
    fireEvent.change(box, { target: { value: "Nowhere at all" } });
    fireEvent.click(screen.getByRole("button", { name: "Set" }));
    expect(await screen.findByText(/no place found/i)).toBeVisible();
    global.fetch = realFetch;
  });

  it("does not take letters typed into the weather box as shortcuts", () => {
    openSettings();
    const box = screen.getByLabelText("Weather location");
    fireEvent.keyDown(box, { key: "s" });
    expect(screen.getByRole("dialog")).toBeVisible();
    fireEvent.keyDown(box, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByRole("button", { name: "Settings" })).toHaveFocus();
  });
});

describe("inside the TV app", () => {
  function startTvApp() {
    const postMessage = jest.fn();
    (window as TvWindow).ReactNativeWebView = { postMessage };
    return () =>
      postMessage.mock.calls.map(([message]) => JSON.parse(message as string));
  }

  it("tells the app when settings open and close", () => {
    const messages = startTvApp();
    openSettings();
    expect(messages()).toContainEqual({ type: "settings", open: true });
    press("Escape");
    expect(messages().at(-1)).toEqual({ type: "settings", open: false });
  });

  it("lets the TV sleep until someone asks for the screen to stay on", () => {
    const messages = startTvApp();
    openSettings();
    expect(wakeLock).toHaveBeenLastCalledWith(false);
    expect(messages()).toContainEqual({ type: "keep-awake", on: false });
    fireEvent.click(screen.getByRole("switch", { name: "Keep the screen on" }));
    expect(wakeLock).toHaveBeenLastCalledWith(true);
    expect(messages().at(-1)).toEqual({ type: "keep-awake", on: true });
  });

  it("hides the full screen button", () => {
    startTvApp();
    openSettings();
    expect(screen.queryByText(/fullscreen/i)).toBeNull();
  });
});

it("keeps a browser display on, as before", () => {
  render(<SignageDashboard />, { wrapper: Providers });
  expect(wakeLock).toHaveBeenLastCalledWith(true);
});
