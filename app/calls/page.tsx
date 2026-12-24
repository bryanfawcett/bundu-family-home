import type { Metadata } from "next";
import { PhoneCall } from "@/components/calls/phone-call";

export const metadata: Metadata = { title: "Family call | Bundu Family Home" };

export default function CallPage() {
  return <PhoneCall />;
}
