import type { Metadata } from "next";
import Link from "next/link";
import { helpSections } from "@/lib/data/content";
import { BUTTON, LINK } from "@/components/ui/styles";
import { ReadingPage } from "@/components/layout/reading-page";

export const metadata: Metadata = {
  title: "Help | Bundu Family",
  description: "Guides for using the family home on a TV, phone or tablet.",
};

export default function HelpPage() {
  return (
    <ReadingPage
      title="Help"
      back="home"
      intro={<p>How to use the family home on your TV, phone or tablet.</p>}
    >
      <ul className="divide-y divide-border">
        {helpSections.map(({ name, description, links }) => (
          <li key={name} className="space-y-3 py-6">
            <h2 className="font-serif! text-[1.5em] leading-tight">{name}</h2>
            <p>{description}</p>
            {links.map(({ href, label }) => (
              <Link
                key={href}
                href={href}
                aria-label={`${label}: ${name}`}
                className={BUTTON.primary}
              >
                {label}
              </Link>
            ))}
          </li>
        ))}
      </ul>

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
