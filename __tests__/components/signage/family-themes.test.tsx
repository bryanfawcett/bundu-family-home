import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { Providers } from "@/app/providers";
import { SettingsPage } from "@/components/settings/settings-page";
import { SignageDashboard } from "@/components/signage/signage-dashboard";
import { ThemeManager } from "@/components/themes/family/theme-manager";
import type { SavedTheme } from "@/lib/family-themes/theme";
import { useSignageStore } from "@/lib/stores/signage-store";

jest.mock("@/lib/hooks/use-wake-lock", () => ({ useWakeLock: () => {} }));
jest.mock("@/lib/signage/detect-location", () => ({
  detectSignageLocation: () => Promise.resolve(),
}));
jest.mock("@/components/signage/widgets/weather-widget", () => ({
  WeatherWidget: () => null,
}));

const rain: SavedTheme = {
  id: "rain-id",
  version: "v1",
  theme: {
    name: "Rainy day",
    colours: {
      night: "#0b1d2a",
      sky: ["#0b1d2a"],
      text: "#d5e6f0",
      highlight: "#ffd740",
    },
    layers: [
      { picture: 0, at: [0, 0], size: [1920, 1080] },
      { picture: 1, at: [0, 0], size: [9, 9], move: "fall", copies: 5 },
    ],
    movements: {},
    countdown: { month: 1, day: 1, to: "the rain", greeting: "Rain!" },
  },
};

let themes: SavedTheme[];
let uploadAnswer: { status: number; body: object };
const request = jest.fn();

beforeEach(() => {
  themes = [rain];
  request.mockReset();
  global.fetch = (async (url: string, init?: RequestInit) => {
    const method = init?.method ?? "GET";
    request(method, url);
    if (method === "DELETE") {
      themes = [];
      return { ok: true, status: 204 };
    }
    const { status, body } =
      method === "POST" ? uploadAnswer : { status: 200, body: { themes } };
    return { ok: status < 400, status, json: async () => body };
  }) as unknown as typeof fetch;
  act(() => useSignageStore.getState().resetSettings());
});

const open = (screenToShow: React.ReactNode) =>
  render(<Providers>{screenToShow}</Providers>);

it("shows an uploaded theme that someone picks in settings", async () => {
  window.location.hash = "theme";
  const settings = open(<SettingsPage />);
  fireEvent.click(await screen.findByRole("button", { name: "Rainy day" }));
  settings.unmount();
  window.location.hash = "";
  const { container } = open(<SignageDashboard />);
  await screen.findByText(/to the rain|Rain!/);
  expect(container.innerHTML).toContain("/api/themes/pictures/v1/0");
  const copies = container.querySelectorAll('[style*="pictures/v1/1"]');
  expect(copies).toHaveLength(5);
  expect(screen.getByText(/to the rain|Rain!/)).toBeInTheDocument();
});

it("shows the normal look when the chosen theme was removed", async () => {
  themes = [];
  act(() => useSignageStore.getState().setTheme("family:rain-id"));
  const { container } = open(<SignageDashboard />);
  await act(async () => {});
  expect(request).toHaveBeenCalledWith("GET", "/api/themes");
  expect(container.querySelector(".scene")).toBeNull();
  expect(container.querySelector(".bg-gradient-to-br")).not.toBeNull();
});

describe("the themes page", () => {
  const choose = async () => {
    const input = screen.getByLabelText("Theme zip");
    const file = new File(["zip"], "rain.zip");
    await act(async () => {
      fireEvent.change(input, { target: { files: [file] } });
    });
  };

  it("says what to fix in a zip", async () => {
    uploadAnswer = { status: 422, body: { problems: ["name is missing."] } };
    open(<ThemeManager />);
    await choose();
    expect(await screen.findByText("name is missing.")).toBeVisible();
  });

  it("adds a theme, and names what was left out", async () => {
    uploadAnswer = {
      status: 201,
      body: { saved: rain, replaced: false, unused: ["notes.txt"] },
    };
    open(<ThemeManager />);
    await choose();
    expect(await screen.findByText("Rainy day is ready.")).toBeVisible();
    expect(screen.getByText(/left out: notes.txt/)).toBeVisible();
  });

  it("asks before it removes a theme, and leaves the screen on Mzizi", async () => {
    act(() => useSignageStore.getState().setTheme("family:rain-id"));
    open(<ThemeManager />);
    const row = (
      await screen.findByRole("heading", { name: "Rainy day" })
    ).closest("li")!;
    fireEvent.click(within(row).getByRole("button", { name: /^Remove/ }));
    expect(request).not.toHaveBeenCalledWith("DELETE", expect.anything());
    fireEvent.click(within(row).getByRole("button", { name: "Remove it" }));
    expect(await screen.findByText(/None yet/)).toBeVisible();
    expect(request).toHaveBeenCalledWith("DELETE", "/api/themes/rain-id");
    expect(useSignageStore.getState().theme).toBe("mzizi");
  });
});
