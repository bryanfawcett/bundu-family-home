import { act, fireEvent, render, screen } from "@testing-library/react";
import { Providers } from "@/app/providers";
import { SignageDashboard } from "@/components/signage/signage-dashboard";
import { settingsSectionFrom } from "@/components/settings/sections";
import { SIGNAGE_CONFIG } from "@/lib/config/constants";
import { useSignageStore } from "@/lib/stores/signage-store";

const wakeLock = jest.fn();
jest.mock("@/lib/hooks/use-wake-lock", () => ({
  useWakeLock: (enabled: boolean) => wakeLock(enabled),
}));
jest.mock("@/lib/signage/detect-location", () => ({
  ...jest.requireActual("@/lib/signage/detect-location"),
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

const asTvApp = () => {
  const postMessage = jest.fn();
  (window as TvWindow).ReactNativeWebView = { postMessage };
  return () =>
    postMessage.mock.calls.map(([message]) => JSON.parse(message as string));
};

function openSettings() {
  render(<SignageDashboard />, { wrapper: Providers });
  fireEvent.click(screen.getByRole("button", { name: /settings/i }));
}

/** Moves down the list of sections, then into the one that is wanted. */
function goInto(section: string) {
  for (let i = 0; i < 5 && focused()?.textContent !== section; i += 1) {
    press("ArrowDown");
  }
  expect(focused()).toHaveTextContent(section);
  press("ArrowRight");
}
const SECTIONS = ["Theme", "Display", "Weather", "Account", "More"];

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
    expect(screen.getByRole("button", { name: "Theme" })).toHaveFocus();
  });

  it.each(SECTIONS)("reaches all of %s with the arrow keys alone", (name) => {
    asTvApp();
    openSettings();
    goInto(name);
    const column = focused()!.closest("[data-remote-column]")!;
    const reached = new Set<Element | null>([focused()]);
    for (let i = 0; i < 8; i += 1) {
      const start = focused() as HTMLElement;
      for (let at = null; at !== focused();) {
        at = focused();
        // A text cursor has to be at the end before the arrow leaves the box.
        if (at instanceof HTMLInputElement) at.setSelectionRange(99, 99);
        press("ArrowRight");
        reached.add(focused());
      }
      act(() => start.focus());
      press("ArrowDown");
      reached.add(focused());
    }
    for (const control of column.querySelectorAll("button, input, a")) {
      expect(reached).toContain(control);
    }
    while (column.contains(focused())) {
      const at = focused();
      if (at instanceof HTMLInputElement) at.setSelectionRange(0, 0);
      press("ArrowLeft");
      expect(focused()).not.toBe(at);
    }
    expect(focused()).toHaveTextContent(name);
  });

  it("shows each section on the way past, and stops at both ends", () => {
    asTvApp();
    openSettings();
    for (const name of SECTIONS) {
      expect(focused()).toHaveTextContent(name);
      expect(focused()).toHaveAttribute("aria-current", "page");
      press("ArrowDown");
    }
    expect(focused()).toHaveTextContent("More");
    for (let i = 0; i < 8; i += 1) press("ArrowUp");
    expect(focused()).toHaveTextContent("Close");
    press("ArrowDown");
    expect(focused()).toHaveTextContent("Theme");
  });

  it("lands on the chosen clock format", () => {
    act(() => useSignageStore.getState().setClockFormat("24h"));
    openSettings();
    goInto("Display");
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
    global.fetch = jest
      .fn()
      .mockResolvedValue({ ok: true, json: async () => [] });
    openSettings();
    goInto("Weather");
    const box = screen.getByLabelText("Type a suburb, town or city");
    fireEvent.change(box, { target: { value: "Nowhere at all" } });
    fireEvent.click(screen.getByRole("button", { name: "Find" }));
    expect(await screen.findByText(/no place found/i)).toBeVisible();
    global.fetch = realFetch;
  });

  it("does not take letters typed into the weather box as shortcuts", () => {
    openSettings();
    goInto("Weather");
    const box = screen.getByLabelText("Type a suburb, town or city");
    fireEvent.keyDown(box, { key: "s" });
    expect(screen.getByRole("dialog")).toBeVisible();
    fireEvent.keyDown(box, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByRole("button", { name: "Settings" })).toHaveFocus();
  });
});

describe("the TV's bar and sidebar", () => {
  const walk = (...keys: string[]) =>
    keys.map((key) => {
      press(key);
      return focused()?.textContent;
    });

  it("starts on Home and goes along the bar", () => {
    asTvApp();
    render(<SignageDashboard />, { wrapper: Providers });
    expect(focused()).toHaveTextContent("Home");
    expect(
      walk("ArrowRight", "ArrowRight", "ArrowRight", "ArrowRight"),
    ).toEqual(["Family", "Call", "Themes", "Profile"]);
    fireEvent.click(focused()!);
    expect(screen.getByRole("heading", { name: "Account" })).toBeVisible();
  });

  it("opens the sidebar past the left end, and closes it with right or Back", () => {
    const messages = asTvApp();
    render(<SignageDashboard />, { wrapper: Providers });
    const sidebar = screen.getByRole("navigation", {
      name: "Everything in the app",
    });
    press("ArrowLeft");
    expect(sidebar).toContainElement(focused() as HTMLElement);
    expect(messages().at(-1)).toEqual({ type: "settings", open: true });
    expect(walk(...Array<string>(6).fill("ArrowDown"))).toEqual([
      "Family messages",
      "Family call",
      "Themes",
      "Settings",
      "Stock prices",
      "Help",
    ]);
    expect(walk(...Array<string>(9).fill("ArrowUp")).at(-1)).toBe("Profile");
    press("ArrowRight");
    expect(sidebar).not.toContainElement(focused() as HTMLElement);
    press("ArrowLeft");
    press("Escape");
    expect(sidebar).not.toContainElement(focused() as HTMLElement);
    expect(messages().at(-1)).toEqual({ type: "settings", open: false });
  });

  it("goes away after a while, and the first press only brings it back", () => {
    jest.useFakeTimers();
    asTvApp();
    render(<SignageDashboard />, { wrapper: Providers });
    press("ArrowRight");
    act(() => jest.advanceTimersByTime(SIGNAGE_CONFIG.TV_NAV_HIDE_MS));
    expect(walk("ArrowRight", "ArrowRight")).toEqual(["Home", "Family"]);
    jest.useRealTimers();
  });

  it("comes back on OK without opening what was chosen", () => {
    jest.useFakeTimers();
    asTvApp();
    render(<SignageDashboard />, { wrapper: Providers });
    const ok = () => fireEvent.keyDown(focused()!, { key: "Enter" });
    act(() => jest.advanceTimersByTime(SIGNAGE_CONFIG.TV_NAV_HIDE_MS));
    // fireEvent answers false when the press was kept from the button.
    expect([ok(), ok()]).toEqual([false, true]);
    jest.useRealTimers();
  });
});

describe("inside the TV app", () => {
  it("tells the app when settings open and close", () => {
    const messages = asTvApp();
    openSettings();
    expect(messages()).toContainEqual({ type: "settings", open: true });
    press("Escape");
    expect(messages().at(-1)).toEqual({ type: "settings", open: false });
  });

  it("lets the TV sleep until someone asks for the screen to stay on", () => {
    const messages = asTvApp();
    openSettings();
    expect(wakeLock).toHaveBeenLastCalledWith(false);
    expect(messages()).toContainEqual({ type: "keep-awake", on: false });
    goInto("Display");
    fireEvent.click(screen.getByRole("switch", { name: "Keep the screen on" }));
    expect(wakeLock).toHaveBeenLastCalledWith(true);
    expect(messages().at(-1)).toEqual({ type: "keep-awake", on: true });
  });

  it("hides the full screen button", () => {
    asTvApp();
    openSettings();
    goInto("Display");
    expect(screen.queryByText(/fullscreen/i)).toBeNull();
  });

  it("sends people to a phone to change how they sign in", () => {
    asTvApp();
    openSettings();
    goInto("Account");
    expect(screen.queryByRole("link", { name: "Your profile" })).toBeNull();
    expect(screen.getByText(/home.bundu.family\/profile/)).toBeVisible();
  });
});

it("keeps a browser display on, as before", () => {
  render(<SignageDashboard />, { wrapper: Providers });
  expect(wakeLock).toHaveBeenLastCalledWith(true);
});

describe("settings in a browser", () => {
  it("leads to the sign-in sections of the profile", () => {
    openSettings();
    for (let i = 0; i < 4; i += 1) press("ArrowDown");
    expect(focused()).toBe(
      screen.getByRole("link", { name: "Two-step sign-in" }),
    );
    expect(focused()).toHaveAttribute("href", "/profile#two-step");
    // Going past a link leaves the section that shows alone.
    expect(screen.getByRole("heading", { name: "Weather" })).toBeVisible();
    press("ArrowDown");
    press("ArrowDown");
    expect(focused()).toHaveTextContent("Help and more");
    expect(screen.getByRole("link", { name: "Guides" })).toBeVisible();
  });

  it("opens on the section a link asks for", () => {
    expect(settingsSectionFrom("weather")).toBe("weather");
    expect(settingsSectionFrom("1")).toBe("theme");
  });
});
