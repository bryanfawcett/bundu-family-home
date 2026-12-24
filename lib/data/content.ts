/** The guides that /help lists, in schema.org WebPageElement vocabulary. */

export interface HelpSection {
  "@type": "WebPageElement";
  name: string;
  description: string;
  href: `/help/${string}`;
}

export const helpSections: HelpSection[] = [
  {
    "@type": "WebPageElement",
    name: "Start Here",
    description: "Set up a TV, phone or tablet, and find your way around.",
    href: "/help/getting-started",
  },
  {
    "@type": "WebPageElement",
    name: "Family Messages",
    description: "Write to your family from a phone or tablet.",
    href: "/help/family-messages",
  },
  {
    "@type": "WebPageElement",
    name: "Family Calls",
    description: "See your family on the TV while you talk.",
    href: "/help/family-calls",
  },
  {
    "@type": "WebPageElement",
    name: "On Your TV",
    description: "The screen saver, and what each kind of TV can show.",
    href: "/help/tv",
  },
  {
    "@type": "WebPageElement",
    name: "Make a Theme",
    description: "Turn your own pictures into a moving scene for the TV.",
    href: "/help/themes",
  },
];
