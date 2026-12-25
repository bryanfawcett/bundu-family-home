import { act, fireEvent, render, screen } from "@testing-library/react";
import { Providers } from "@/app/providers";
import { NotAllowedError } from "@/lib/signage/detect-location";
import { WeatherSettings } from "@/components/signage/weather-settings";
import { useSignageStore } from "@/lib/stores/signage-store";

const mockDetect = jest.fn();
const mockLocate = jest.fn();
let mockBrowser = false;
jest.mock("@/lib/signage/detect-location", () => ({
  ...jest.requireActual("@/lib/signage/detect-location"),
  canLocate: () => mockBrowser,
  locateHere: () => mockLocate(),
  detectSignageLocation: (found: unknown) => mockDetect(found),
}));

const TOWNS = [
  { name: "Bulawayo", lat: -20.15, lon: 28.58 },
  { name: "Mutare", lat: -18.97, lon: 32.67 },
];
const place = () => useSignageStore.getState().weatherLocation;

let found: { lat: number; lon: number; name: string }[] = [];
let own: Record<"home" | "work", (typeof TOWNS)[0] | null>;
beforeEach(() => {
  own = { home: null, work: null };
  mockBrowser = false;
  global.fetch = jest.fn(async (url: string) => ({
    ok: true,
    json: async () =>
      url.startsWith("/api/signage/towns")
        ? TOWNS
        : url.startsWith("/api/signage/own-places")
          ? own
          : found,
  })) as unknown as typeof fetch;
  act(() =>
    useSignageStore.getState().setWeatherLocation({
      name: "Harare, ZW",
      lat: -17.83,
      lon: 31.05,
      source: "ip",
    }),
  );
});

it("says when the place is a guess, and lets a remote pick a town", async () => {
  render(<WeatherSettings />, { wrapper: Providers });
  expect(screen.getByText(/a guess from your internet/)).toBeVisible();
  fireEvent.click(await screen.findByRole("button", { name: "Bulawayo" }));
  expect(place()).toEqual({
    name: "Bulawayo",
    lat: -20.15,
    lon: 28.58,
    source: "manual",
  });
  expect(screen.getByText("This shows Bulawayo.")).toBeVisible();
});

it("asks which one when a typed name has several", async () => {
  found = [
    {
      lat: 39.7990175,
      lon: -89.6439575,
      name: "Springfield, Illinois, United States",
    },
    {
      lat: 42.1018764,
      lon: -72.5886727,
      name: "Springfield, Massachusetts, United States",
    },
  ];
  render(<WeatherSettings />, { wrapper: Providers });
  fireEvent.change(screen.getByLabelText("Type a suburb, town or city"), {
    target: { value: "Springfield" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Find" }));
  fireEvent.click(
    await screen.findByRole("button", {
      name: "Springfield, Massachusetts, United States",
    }),
  );
  // Rounded, so that it names a town and not a street.
  expect(place()).toMatchObject({
    name: "Springfield",
    lat: 42.1,
    lon: -72.59,
  });
});

it("goes back to finding the place, and keeps it if that fails", async () => {
  render(<WeatherSettings />, { wrapper: Providers });
  fireEvent.click(await screen.findByRole("button", { name: "Mutare" }));
  const again = screen.getByRole("button", { name: "Find my place for me" });

  mockDetect.mockImplementationOnce(async (tell) =>
    tell({ name: "Harare", lat: -17.83, lon: 31.05, source: "fallback" }),
  );
  await act(async () => fireEvent.click(again));
  expect(place()?.name).toBe("Mutare");
  expect(screen.getByRole("status")).toHaveTextContent("Couldn't find it");

  mockDetect.mockImplementationOnce(async (tell) =>
    tell({ name: "Harare, ZW", lat: -17.83, lon: 31.05, source: "ip" }),
  );
  await act(async () => fireEvent.click(again));
  expect(place()).toMatchObject({ name: "Harare, ZW", source: "ip" });
});

it("asks a browser for its location only when someone taps", async () => {
  mockBrowser = true;
  render(<WeatherSettings />, { wrapper: Providers });
  fireEvent.click(await screen.findByRole("button", { name: "Mutare" }));
  expect(mockLocate).not.toHaveBeenCalled();
  const button = screen.getByRole("button", { name: "Use my location" });

  mockLocate.mockRejectedValueOnce(new NotAllowedError("denied"));
  await act(async () => fireEvent.click(button));
  expect(place()?.name).toBe("Mutare");
  expect(screen.getByRole("status")).toHaveTextContent("isn't sharing");

  mockLocate.mockResolvedValueOnce({
    name: "Woodlands",
    lat: 1.44,
    lon: 103.79,
    source: "gps",
  });
  await act(async () => fireEvent.click(button));
  expect(place()?.name).toBe("Woodlands");
});

it("never offers a TV its location", async () => {
  render(<WeatherSettings />, { wrapper: Providers });
  await screen.findByRole("button", { name: "Mutare" });
  expect(screen.queryByRole("button", { name: "Use my location" })).toBeNull();
});

it("offers the home and work in the profile", async () => {
  // Wherever the test runs, its clock is the one at home.
  const lon = -new Date().getTimezoneOffset() / 4;
  own = {
    home: { name: "Home", lat: -17.79, lon },
    work: { name: "Work", lat: -17.83, lon },
  };
  render(<WeatherSettings />, { wrapper: Providers });
  fireEvent.click(await screen.findByRole("button", { name: "Work" }));
  expect(place()).toEqual({ ...own.work, source: "manual" });
  fireEvent.click(screen.getByRole("button", { name: "Home" }));
  // Not a copy: the TV follows the profile.
  expect(place()).toEqual({ ...own.home, source: "home" });
  expect(screen.getByText(/the weather at your home/)).toBeVisible();
});

it("shows neither when the profile has none", async () => {
  render(<WeatherSettings />, { wrapper: Providers });
  await screen.findByRole("button", { name: "Mutare" });
  expect(screen.queryByRole("button", { name: "Home" })).toBeNull();
});
