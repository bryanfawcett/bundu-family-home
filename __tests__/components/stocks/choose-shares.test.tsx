import { act, fireEvent, render, screen } from "@testing-library/react";
import { Providers } from "@/app/providers";
import { StocksBoard } from "@/components/stocks/stocks-board";

let canChange: boolean;
let chosen: string[] | null;
const USUAL = ["AAPL"];
const NAMES: Record<string, string> = {
  AAPL: "Apple Inc.",
  "NPN.JO": "Naspers Limited",
};

beforeEach(() => {
  canChange = true;
  chosen = null;
  window.location.hash = "";
  global.fetch = jest.fn(async (url: string, init?: RequestInit) => {
    const { pathname } = new URL(url, "http://localhost");
    if (init?.method === "PUT") {
      chosen = JSON.parse(String(init.body)).symbols;
    }
    const symbols = chosen ?? USUAL;
    const answers: Record<string, object> = {
      "/api/family/stocks": {
        data: { symbols, isUsual: chosen === null, canChange },
      },
      "/api/signage/stocks": {
        symbols,
        stocks: symbols.map((symbol) => ({
          symbol,
          name: NAMES[symbol],
          price: 1,
          currency: "USD",
          changePercent: null,
        })),
      },
      "/api/signage/stocks/search": {
        found: [
          {
            symbol: "NPN.JO",
            name: "Naspers Limited",
            exchange: "Johannesburg Stock Exchange",
          },
        ],
      },
    };
    return { ok: true, json: async () => answers[pathname] ?? { rates: [] } };
  }) as unknown as typeof fetch;
});

it("lets a parent add and remove shares, and go back to the usual ones", async () => {
  render(<StocksBoard />, { wrapper: Providers });
  fireEvent.click(await screen.findByRole("button", { name: "Choose shares" }));
  fireEvent.change(await screen.findByLabelText("Type a company's name"), {
    target: { value: "naspers" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Find" }));
  fireEvent.click(await screen.findByRole("button", { name: /^Add Naspers/ }));
  expect(
    await screen.findByRole("button", { name: /^Added Naspers/ }),
  ).toBeDisabled();
  expect(chosen).toEqual(["AAPL", "NPN.JO"]);

  fireEvent.click(
    await screen.findByRole("button", { name: "Remove Apple Inc., AAPL" }),
  );
  expect(await screen.findByText("Removed: Apple Inc.")).toBeVisible();
  expect(chosen).toEqual(["NPN.JO"]);

  fireEvent.click(
    screen.getByRole("button", { name: "Go back to the usual shares" }),
  );
  expect(
    await screen.findByRole("button", { name: "Remove Apple Inc., AAPL" }),
  ).toBeVisible();
  expect(chosen).toBeNull();
});

it("offers it to nobody else", async () => {
  canChange = false;
  render(<StocksBoard />, { wrapper: Providers });
  expect(await screen.findByText("Apple Inc.")).toBeVisible();
  expect(screen.queryByRole("button", { name: "Choose shares" })).toBeNull();
  act(() => {
    window.location.hash = "choose";
    window.dispatchEvent(new HashChangeEvent("hashchange"));
  });
  expect(await screen.findByText(/Only a parent can choose/)).toBeVisible();
});
