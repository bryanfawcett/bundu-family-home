import type { Metadata } from "next";
import Link from "next/link";
import { Guides } from "@/components/help/guides";
import { LINK } from "@/components/ui/styles";
import { ReadingPage } from "@/components/layout/reading-page";

export const metadata: Metadata = {
  title: "Help | Bundu Family",
  description: "Guides for using the family home on a TV, phone or tablet.",
};

export default function HelpPage() {
  return (
    <ReadingPage
      title="Help"
      className="space-y-5"
      signedOut
      intro={<p>How to use the family home on your TV, phone or tablet.</p>}
    >
      <Guides />

      <p>
        Still stuck?{" "}
        <Link href="/support" className={LINK}>
          Write to us
        </Link>
        .
      </p>
    </ReadingPage>
  );
}
