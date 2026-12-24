/** The guides that /help lists, in schema.org WebPageElement vocabulary. */

export interface HelpSection {
  "@type": "WebPageElement";
  name: string;
  description: string;
  links: { href: string; label: string }[];
}

export const helpSections: HelpSection[] = [
  {
    "@type": "WebPageElement",
    name: "Start Here",
    description: "Set up a TV, phone or tablet, and find your way around.",
    links: [{ href: "/help/getting-started", label: "Read the Guide" }],
  },
  {
    "@type": "WebPageElement",
    name: "Family Messages",
    description: "Write to your family from a phone or tablet.",
    links: [{ href: "/help/family-messages", label: "Read the Guide" }],
  },
  {
    "@type": "WebPageElement",
    name: "Family Calls",
    description: "See your family on the TV while you talk.",
    links: [{ href: "/help/family-calls", label: "Read the Guide" }],
  },
  {
    "@type": "WebPageElement",
    name: "On Your TV",
    description: "The screen saver, and what each kind of TV can show.",
    links: [{ href: "/help/tv", label: "Read the Guide" }],
  },
  {
    "@type": "WebPageElement",
    name: "Make a Theme",
    description: "Turn your own pictures into a moving scene for the TV.",
    links: [{ href: "/help/themes", label: "Read the Guide" }],
  },
];
