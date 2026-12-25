import type { Metadata } from "next";
import { LandingPage } from "@/components/landing/landing-page";

export const metadata: Metadata = {
  title: "Bundu Family | One home for the whole family",
  description:
    "A private place for one family to write, call and be together, on phones, tablets and the TV.",
};

/** Only for someone who isn't signed in. proxy.ts sends the others on. */
export default LandingPage;
