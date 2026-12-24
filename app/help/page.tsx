import type { Metadata } from "next";
import Link from "next/link";
import { helpSections } from "@/lib/data/content";

export const metadata: Metadata = {
  title: "Help | Bundu Family Home",
  description: "Guides for using the family home on a TV, phone or tablet.",
};

export default function HelpPage() {
  return (
    <main
      id="main-content"
      className="mx-auto min-h-screen max-w-2xl space-y-10 px-6 py-12 text-lg leading-relaxed"
    >
      <header className="space-y-4">
        <h1 className="text-4xl leading-tight">Help</h1>
        <p>How to use the family home on your TV, phone or tablet.</p>
      </header>

      <ul className="divide-y divide-border">
        {helpSections.map(({ name, description, links }) => (
          <li key={name} className="space-y-3 py-6">
            <h2 className="text-2xl">{name}</h2>
            <p>{description}</p>
            {links.map(({ href, label }) => (
              <Link
                key={href}
                href={href}
                aria-label={`${label}: ${name}`}
                className="inline-flex min-h-12 items-center rounded-full bg-stone-950 px-6 text-base font-semibold text-stone-50 outline-none focus-visible:ring-4 focus-visible:ring-purple-600 focus-visible:ring-offset-2"
              >
                {label}
              </Link>
            ))}
          </li>
        ))}
      </ul>

      <p>
        Still stuck?{" "}
        <Link
          href="/support"
          className="font-semibold text-tanzanite underline"
        >
          Write to us
        </Link>
        .
      </p>
    </main>
  );
}
