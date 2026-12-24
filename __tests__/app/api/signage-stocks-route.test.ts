/** @jest-environment node */
import { NextRequest } from "next/server";
import { GET } from "@/app/api/signage/stocks/route";
import { SIGNAGE_CONFIG } from "@/lib/config/constants";

const getMultipleQuotes = jest.fn();
jest.mock("@/lib/api/stocks", () => ({
  getMultipleQuotes: (symbols: string[]) => getMultipleQuotes(symbols),
}));

const ask = (query = "") =>
  GET(new NextRequest(`https://home.example/api/signage/stocks${query}`));

beforeEach(() => {
  delete process.env.SIGNAGE_STOCK_SYMBOLS;
  getMultipleQuotes.mockReset().mockResolvedValue({});
});

it("asks for the chosen shares, or else the usual ones", async () => {
  await ask("?symbols=aapl,%20ko,");
  expect(getMultipleQuotes).toHaveBeenLastCalledWith(["AAPL", "KO"]);
  await ask();
  expect(getMultipleQuotes).toHaveBeenLastCalledWith(
    SIGNAGE_CONFIG.DEFAULT_STOCK_SYMBOLS,
  );
});

it("refuses a list that would flood the source", async () => {
  const many = Array(SIGNAGE_CONFIG.MAX_STOCK_SYMBOLS + 1).fill("A");
  expect((await ask(`?symbols=${many}`)).status).toBe(400);
  expect(getMultipleQuotes).not.toHaveBeenCalled();

  // The family's own list isn't a stranger's: it may be longer.
  process.env.SIGNAGE_STOCK_SYMBOLS = many.join(",");
  expect((await ask()).status).toBe(200);
});
