import { act, fireEvent, render, screen } from "@testing-library/react";
import { Providers } from "@/app/providers";
import { WeatherSettings } from "@/components/signage/weather-settings";
import { useSignageStore } from "@/lib/stores/signage-store";

const mockDetect = jest.fn();
jest.mock("@/lib/signage/detect-location", () => ({
  detectSignageLocation: (found: unknown) => mockDetect(found),
}));

const TOWNS = [
  { name: "Bulawayo", lat: -20.15, lon: 28.58 },
  { name: "Mutare", lat: -18.97, lon: 32.67 },
];
const place = () => useSignageStore.getState().weatherLocation;

let found: { lat: string; lon: string; display_name: string }[] = [];
beforeEach(() => {
  global.fetch = jest.fn(async (url: string) => ({
    ok: true,
    json: async () => (url === "/api/signage/towns" ? TOWNS : found),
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
      lat: "39.7990175",
      lon: "-89.6439575",
      display_name: "Springfield, Sangamon County, Illinois, United States",
    },
    {
      lat: "42.1018764",
      lon: "-72.5886727",
      display_name: "Springfield, Hampden County, Massachusetts, United States",
    },
  ];
  render(<WeatherSettings />, { wrapper: Providers });
  fireEvent.change(screen.getByLabelText("Type a town or city"), {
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
