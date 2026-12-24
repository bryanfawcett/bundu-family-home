import type { Metadata } from "next";
import { TvCall } from "@/components/calls/tv-call";

export const metadata: Metadata = { title: "Family call | Bundu Family Home" };

export default function TvCallPage() {
  return <TvCall />;
}
