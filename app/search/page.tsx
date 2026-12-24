import type { Metadata } from "next";
import { SearchPage } from "@/components/search/search-page";

export const metadata: Metadata = {
  title: "Search | Bundu Family",
  description: "Find people, messages, settings and guides on this device.",
};

export default function Page() {
  return <SearchPage />;
}
