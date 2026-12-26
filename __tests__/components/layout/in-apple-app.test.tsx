import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import FamilyMessagesGuide from "@/app/help/family-messages/page";
import GettingStartedGuide from "@/app/help/getting-started/page";
import TvGuide from "@/app/help/tv/page";
import { InstallPage } from "@/components/install/install-page";
import { StocksBoard } from "@/components/stocks/stocks-board";

const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X)";
/** An iPad's web pages say that it is a Mac. */
const IPAD = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)";
const ANDROID = "Mozilla/5.0 (Linux; Android 16; Pixel 9)";
/** What Apple's review doesn't want to read inside an app. */
const NOT_IN_AN_APPLE_APP = /android|google|testflight|being tested|chrome/i;

const agent = jest.spyOn(window.navigator, "userAgent", "get");
const app = window as { BunduFamilyApp?: boolean };

const rate = (label: string, source: string) => ({
  pair: label,
  label,
  source,
  rate: 0.75,
});
const ANSWERS: Record<string, unknown> = {
  "/api/signage/rates": {
    rates: [rate("SGD/USD", "ecb"), rate("Gold", "yahoo")],
  },
  "/api/signage/stocks": { stocks: [], symbols: [] },
};

function open(page: React.ReactElement) {
  global.fetch = jest.fn(async (path: string) => ({
    ok: true,
    status: 200,
    json: async () => ANSWERS[path] ?? { data: {} },
  })) as unknown as typeof fetch;
  return render(
    <QueryClientProvider client={new QueryClient()}>
      {page}
    </QueryClientProvider>,
  ).container;
}

afterEach(() => {
  delete app.BunduFamilyApp;
});

const PAGES: [string, () => React.ReactElement][] = [
  ["the install page", () => <InstallPage />],
  ["the start guide", () => <GettingStartedGuide />],
  ["the TV guide", () => <TvGuide />],
  ["the messages guide", () => <FamilyMessagesGuide />],
];

describe.each(PAGES)("%s", (_, page) => {
  it.each([IPHONE, IPAD])("names no other system in the app: %s", (device) => {
    app.BunduFamilyApp = true;
    agent.mockReturnValue(device);
    expect(open(page()).textContent).not.toMatch(NOT_IN_AN_APPLE_APP);
  });

  it("stays as it is in the Android app and in a browser", () => {
    agent.mockReturnValue(ANDROID);
    app.BunduFamilyApp = true;
    expect(open(page()).textContent).toMatch(/android/i);
    delete app.BunduFamilyApp;
    agent.mockReturnValue(IPHONE);
    expect(open(page()).textContent).toMatch(/android/i);
  });
});

it("says how to get the app on an iPad and an Apple TV", () => {
  app.BunduFamilyApp = true;
  agent.mockReturnValue(IPHONE);
  open(<InstallPage />);
  expect(screen.getByText("On another iPhone or iPad")).toBeVisible();
  expect(screen.getByText("On an Apple TV")).toBeVisible();
});

it("shows only the central bank's rates in the iPhone and iPad app", async () => {
  app.BunduFamilyApp = true;
  agent.mockReturnValue(IPHONE);
  open(<StocksBoard />);
  expect(await screen.findByText("SGD/USD")).toBeVisible();
  expect(screen.getByText("European Central Bank")).toBeVisible();
  expect(screen.queryByText("Gold")).toBeNull();
  expect(screen.queryByText("Shares")).toBeNull();
});

it("shows every price in a browser", async () => {
  agent.mockReturnValue(IPHONE);
  open(<StocksBoard />);
  expect(await screen.findByText("Gold")).toBeVisible();
  expect(screen.getByText("Shares")).toBeVisible();
});
