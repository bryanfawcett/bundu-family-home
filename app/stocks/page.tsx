import type { Metadata } from "next";
import { StocksBoard } from "@/components/stocks/stocks-board";

export const metadata: Metadata = {
  title: "Stocks and exchange rates | Bundu Family Home",
  description: "Share prices, exchange rates, gold and silver.",
};

export default function StocksPage() {
  return <StocksBoard />;
}
